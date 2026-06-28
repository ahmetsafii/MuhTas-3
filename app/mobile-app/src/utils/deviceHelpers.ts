// src/utils/deviceHelpers.ts
export const getDeviceBattery = (device: any): number | null => {
  if (device.type === 'HUB') return device.hub_battery;
  if (device.type === 'MOTION') return device.motion_battery;
  return null; // Relays don't have batteries
};

export const getBatteryIcon = (level: number) => {
  if (level >= 90) return 'battery';
  if (level >= 70) return 'battery-80';
  if (level >= 40) return 'battery-50';
  if (level >= 15) return 'battery-20';
  return 'battery-alert';
};