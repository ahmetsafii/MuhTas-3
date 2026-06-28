// src/hooks/useHomeTelemetry.ts
import { useFocusEffect } from 'expo-router';
import mqtt from 'mqtt';
import { useCallback, useState } from 'react';

export const useHomeTelemetry = (hubSerialNumber: string | null) => {
  const [liveData, setLiveData] = useState<any>(null);
  const [isMqttConnected, setIsMqttConnected] = useState(false);

  useFocusEffect(
    useCallback(() => {
      // Don't connect if we don't have a hub to listen to
      if (!hubSerialNumber) return;

      // Connect to the MQTT Broker via Secure WebSockets
      const brokerUrl = 'wss://ahmetsafi.com/mqtt'; 
      
      console.log(`[MQTT] Connecting to ${brokerUrl}...`);
      const client = mqtt.connect(brokerUrl, {
        clientId: `vitalhome_app_${Math.random().toString(16).slice(2, 8)}`,
        clean: true,
        connectTimeout: 4000,
        reconnectPeriod: 2000, 
      });

      // 1. EXACT TOPIC FROM YOUR C CODE
      const targetTopic = `hub/${hubSerialNumber}/telemetry/air_quality`;

      client.on('connect', () => {
        console.log('[MQTT] Connected successfully!');
        setIsMqttConnected(true);
        
        client.subscribe(targetTopic, (err) => {
          if (!err) {
            console.log(`[MQTT] Subscribed to ${targetTopic}`);
          } else {
            console.error('[MQTT] Subscription error:', err);
          }
        });
      });

client.on('message', (topic, message) => {
        if (topic === targetTopic) {
          try {
            const payload = JSON.parse(message.toString());
            
            // 1. Convert ESP32 seconds to JavaScript milliseconds
            const timestampMs = payload.ts * 1000; 
            const date = new Date(timestampMs);
            const now = new Date().getTime();
            
            // 2. Calculate how old the data is
            const diffMins = Math.floor((now - timestampMs) / 60000);
            
            let timeString = '';
            if (diffMins < 1) {
              timeString = 'Just now';
            } else if (diffMins < 60) {
              timeString = `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
            } else if (diffMins < 1440) {
              timeString = `Today at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
            } else {
              timeString = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            }

            setLiveData({
              temperature: payload.temp?.toFixed(1) || '--',
              humidity: payload.hum?.toFixed(1) || '--',
              co2: payload.co2 || '--',
              voc: payload.voc !== undefined ? payload.voc.toFixed(2) : '--', 
              iaq: payload.iaq || 0,
              // 3. Pass the formatted time and staleness flag to the UI
              lastUpdated: timeString,
              isStale: diffMins > 5 // If data is older than 5 mins, we consider the sensor offline
            });
          } catch (error) {
            console.error('[MQTT] Failed to parse telemetry payload:', error);
          }
        }
      });

      client.on('error', (err) => {
        console.error('[MQTT] Connection error:', err);
      });

      client.on('offline', () => {
        setIsMqttConnected(false);
      });

      // CLEANUP: Disconnect when user switches tabs
      return () => {
        console.log('[MQTT] Screen unfocused. Disconnecting from broker.');
        client.end(); 
        setIsMqttConnected(false);
      };
      
    }, [hubSerialNumber]) 
  );

  return { liveData, isMqttConnected };
};