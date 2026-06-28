import * as Device from 'expo-device';
import { useEffect, useState } from 'react';
import {
  PermissionsAndroid,
  Platform
} from 'react-native';
import BleManager, {
  BleDisconnectPeripheralEvent,
  BleScanCallbackType,
  BleScanMatchMode,
  BleScanMode,
  Peripheral,
} from 'react-native-ble-manager';

const SERVICE_UUID     = 'aaaa'; 
const CHAR_AUTH_UUID   = 'ff01';
const CHAR_SSID_UUID   = 'ff02';
const CHAR_PASS_UUID   = 'ff03';
const CHAR_STATUS_UUID = 'ff04'; 

const stringToBytes = (string: string) => {
  const array = [];
  for (let i = 0; i < string.length; i++) {
    const charCode = string.charCodeAt(i);
    if (charCode < 0x80) {
      array.push(charCode);
    } else if (charCode < 0x800) {
      array.push(0xc0 | (charCode >> 6), 0x80 | (charCode & 0x3f));
    } else if (charCode < 0xd800 || charCode >= 0xe000) {
      array.push(0xe0 | (charCode >> 12), 0x80 | ((charCode >> 6) & 0x3f), 0x80 | (charCode & 0x3f));
    } else {
      i++;
      const nextCharCode = string.charCodeAt(i);
      const code = 0x10000 + (((charCode & 0x3ff) << 10) | (nextCharCode & 0x3ff));
      array.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return array;
};

export const useBLE = () => {
  const [isScanning, setIsScanning] = useState(false);
  const [peripherals, setPeripherals] = useState<Map<string, Peripheral>>(new Map());
  const [connectedDevice, setConnectedDevice] = useState<Peripheral | null>(null);
  const [provisioningStatus, setProvisioningStatus] = useState<'IDLE' | 'SUCCESS' | 'FAIL'>('IDLE');

  useEffect(() => {
    BleManager.start({ showAlert: false });

    const listeners = [
      BleManager.onDiscoverPeripheral(handleDiscoverPeripheral),
      BleManager.onStopScan(handleStopScan),
      BleManager.onDisconnectPeripheral(handleDisconnectedPeripheral),
      
      BleManager.onDidUpdateValueForCharacteristic(
        ({ value, characteristic }) => {
          const charUUID = characteristic.toLowerCase();
          console.log(`📡 [BLE NOTIF] Char: ${charUUID} | Value: ${value[0]}`);

          if (charUUID.includes('ff04')) {
            const code = value[0];
            console.log(`🎯 [PROVISIONING] Received Code: ${code}`);
            if (code === 1) {
              setProvisioningStatus('SUCCESS');
            } else {
              setProvisioningStatus('FAIL');
            }
          }
        }
      ),
    ];

    return () => {
      listeners.forEach((listener) => listener.remove());
    };
  }, []);

  const handleDiscoverPeripheral = (peripheral: Peripheral) => {
    const localName = peripheral.advertising?.localName;
    const deviceName = peripheral.name;
    
    // --- REVERTED: ONLY LOOK FOR YOUR ESP32 ---
    const isTarget = (deviceName === 'ENGDSG_HOME') || (localName === 'ENGDSG_HOME');

    if (isTarget) {
      console.log(`✅ Found Hub: ${peripheral.id}`);
      setPeripherals((map) => new Map(map.set(peripheral.id, peripheral)));
    }
  };

  const handleStopScan = () => setIsScanning(false);

  const handleDisconnectedPeripheral = (event: BleDisconnectPeripheralEvent) => {
    setConnectedDevice(null);
    setProvisioningStatus('IDLE'); 
    setPeripherals((map) => {
      const p = map.get(event.peripheral);
      if (p) {
        p.connected = false;
        return new Map(map.set(event.peripheral, p));
      }
      return map;
    });
  };

  const startScan = async () => {
    if (isScanning) return;
    const permissionGranted = await requestPermissions();
    if (!permissionGranted) {
        console.warn('[useBLE] Permissions denied');
        return;
    }

    setPeripherals(new Map());
    setIsScanning(true);
    
    try {
      console.debug('[useBLE] Starting scan...');
      await BleManager.scan({
        serviceUUIDs: [], 
        seconds: 30,
        allowDuplicates: true,
        matchMode: BleScanMatchMode.Sticky,
        scanMode: BleScanMode.LowLatency,
        callbackType: BleScanCallbackType.AllMatches,
      });
    } catch (error) {
      console.error('[useBLE] Scan error:', error);
      setIsScanning(false);
    }
  };

  const connectToDevice = async (device: Peripheral) => {
    try {
      await BleManager.connect(device.id);
      setConnectedDevice(device);
      
      const peripheralInfo = await BleManager.retrieveServices(device.id);
      
      try {
        await BleManager.startNotification(device.id, SERVICE_UUID, CHAR_STATUS_UUID);
        console.debug('[useBLE] Notification started on FF04');
      } catch (err) {
        console.warn('[useBLE] Notification start failed:', err);
      }
      
    } catch (error) {
      console.error('[useBLE] Connection error:', error);
      throw error;
    }
  };

  const disconnectFromDevice = async (deviceId: string) => {
    try {
      await BleManager.disconnect(deviceId);
    } catch (error) {
      console.error('[useBLE] Disconnect error:', error);
    }
  };

  const writeCredentials = async (deviceId: string, key: string, ssid: string, pass: string) => {
    try {
      setProvisioningStatus('IDLE');
      
      await BleManager.write(deviceId, SERVICE_UUID, CHAR_AUTH_UUID, stringToBytes(key));
      await new Promise(r => setTimeout(r, 500));

      await BleManager.write(deviceId, SERVICE_UUID, CHAR_SSID_UUID, stringToBytes(ssid));
      await new Promise(r => setTimeout(r, 500));

      console.debug('[useBLE] Writing Password without response...');
      await BleManager.writeWithoutResponse(deviceId, SERVICE_UUID, CHAR_PASS_UUID, stringToBytes(pass));
      
      return true;
    }  catch (error) {
      console.error('[useBLE] Write Error:', error);
      throw error;
    }
  };

  const resetStatus = () => setProvisioningStatus('IDLE');

const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      // 1. Ask for Software Permissions First
      if ((Device.platformApiLevel ?? -1) >= 31) {
        const result = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);
        
        if (
          result['android.permission.BLUETOOTH_SCAN'] !== PermissionsAndroid.RESULTS.GRANTED ||
          result['android.permission.BLUETOOTH_CONNECT'] !== PermissionsAndroid.RESULTS.GRANTED
        ) {
          return false;
        }
      } else {
        const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
        if (result !== PermissionsAndroid.RESULTS.GRANTED) return false;
      }

      // 2. FORCE HARDWARE BLUETOOTH ON (Android Only)
      try {
        // This triggers the native Android popup asking the user to turn on Bluetooth
        await BleManager.enableBluetooth();
      } catch (error) {
        // User clicked "Deny" on the popup, or it failed
        console.warn('User refused to enable Bluetooth hardware');
        return false;
      }
    }
    
    return true; 
  };

  return {
    startScan, connectToDevice, disconnectFromDevice, writeCredentials,
    resetStatus, provisioningStatus, isScanning, connectedDevice,
    peripherals: Array.from(peripherals.values()),
  };
};