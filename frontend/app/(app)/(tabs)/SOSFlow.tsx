import { Feather } from '@expo/vector-icons';
import LottieView from 'lottie-react-native';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Button } from '../../../src/ui';

const emergencyServices = [
    { id: 'police', name: 'Police', icon: 'shield' },
    { id: 'medical', name: 'Medical', icon: 'activity' },
    { id: 'fire', name: 'Fire', icon: 'wind' },
    { id: 'crisis', name: 'Crisis Helpline', icon: 'headphones' },
    { id: 'roadside', name: 'Roadside', icon: 'truck' },
    { id: 'other', name: 'Other', icon: 'alert-triangle' },
];

interface SOSFlowProps {
  navigation?: any;
}

export default function SOSFlow({ navigation }: SOSFlowProps) {
  const [step, setStep] = useState('services');
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [description, setDescription] = useState('');

  const toggleService = (serviceId: string) => {
    setSelectedServices(prev => 
      prev.includes(serviceId)
        ? prev.filter(id => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  const sendEmergencyAlert = () => {
    setStep('connecting');
    setTimeout(() => {
      setStep('connected');
    }, 3000); // Simulate connection time
  };

  const renderServicesStep = () => (
    <Animated.View entering={FadeIn} exiting={FadeOut}>
      <Text style={styles.title}>Select Emergency Services</Text>
      <Text style={styles.subtitle}>Choose the services you need.</Text>
      <FlatList
        data={emergencyServices}
        numColumns={2}
        keyExtractor={item => item.id}
        renderItem={({ item }) => {
          const isSelected = selectedServices.includes(item.id);
          return (
            <TouchableOpacity 
              style={[styles.serviceCard, isSelected && styles.selectedCard]}
              onPress={() => toggleService(item.id)}
            >
              <Feather name={item.icon as any} size={24} color={isSelected ? '#fff' : '#18181b'} />
              <Text style={[styles.serviceName, isSelected && {color: '#fff'}]}>{item.name}</Text>
            </TouchableOpacity>
          );
        }}
      />
      <Button 
        title="Next"
        onPress={() => setStep('details')} 
        disabled={selectedServices.length === 0}
      />
    </Animated.View>
  );

  const renderDetailsStep = () => (
    <Animated.View entering={FadeIn} exiting={FadeOut}>
      <Text style={styles.title}>Add Details (Optional)</Text>
      <Text style={styles.subtitle}>Provide more information about the situation.</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g., 'I'm at the corner of Main and 1st, someone is hurt.'"
        multiline
        value={description}
        onChangeText={setDescription}
      />
      <Button 
        title="Send Emergency Alert"
        onPress={sendEmergencyAlert} 
        style={styles.sosButton}
      />
      <Button 
        title="Back"
        variant="ghost" 
        onPress={() => setStep('services')}
      />
    </Animated.View>
  );

  const renderConnectingStep = () => (
    <Animated.View style={styles.centerContent} entering={FadeIn} exiting={FadeOut}>
      <LottieView
        source={require('../../../assets/animations/connecting.json')} // Make sure to add this file
        autoPlay
        loop
        style={styles.lottie}
      />
      <Text style={styles.connectingText}>Connecting to Emergency Services...</Text>
    </Animated.View>
  );

  const renderConnectedStep = () => (
    <Animated.View style={styles.centerContent} entering={FadeIn}>
      <LottieView
        source={require('../../../assets/animations/success.json')} // Make sure to add this file
        autoPlay
        loop={false}
        style={styles.lottie}
      />
      <Text style={styles.title}>Connected!</Text>
      <Text style={styles.subtitle}>Help is on the way. Your guardians have been notified.</Text>
      <Button 
        title="Done"
        onPress={() => navigation?.goBack()}
      />
    </Animated.View>
  );

  return (
    <View style={styles.container}>
      {step === 'services' && renderServicesStep()}
      {step === 'details' && renderDetailsStep()}
      {step === 'connecting' && renderConnectingStep()}
      {step === 'connected' && renderConnectedStep()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f4f5',
    padding: 24,
    justifyContent: 'center',
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#71717a',
    textAlign: 'center',
    marginBottom: 32,
  },
  serviceCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    margin: 8,
    alignItems: 'center',
    justifyContent: 'center',
    height: 120,
  },
  selectedCard: {
    backgroundColor: '#18181b',
  },
  serviceName: {
    marginTop: 10,
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 15,
    height: 120,
    padding: 20,
    textAlignVertical: 'top',
    marginBottom: 20,
  },
  sosButton: {
    backgroundColor: '#ef4444',
  },
  lottie: {
    width: 200,
    height: 200,
  },
  connectingText: {
    marginTop: 20,
    fontSize: 18,
    fontWeight: '600',
  },
});
