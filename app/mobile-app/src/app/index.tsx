// src/app/index.tsx
import React from 'react';
import { View, ActivityIndicator } from 'react-native';

export default function Index() {
  return (
    <View style={{ flex: 1, backgroundColor: '#121121', justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" color="#4d43e5" />
    </View>
  );
}