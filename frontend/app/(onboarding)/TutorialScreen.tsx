import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Button } from '../../src/ui/components/Button';

const tutorialSteps = [
  {
    icon: 'shield',
    title: 'Emergency SOS',
    description: 'Press and hold the SOS button for 3 seconds to activate emergency mode. Your location will be shared with guardians and authorities.',
    color: '#FEE2E2',
    iconColor: '#EF4444',
  },
  {
    icon: 'zap',
    title: 'Silent Mode',
    description: 'In dangerous situations, use silent mode to send alerts without any sound or vibration. Double-tap the side of your phone.',
    color: '#FFEDD5',
    iconColor: '#F97316',
  },
  {
    icon: 'users',
    title: 'Guardian Network',
    description: 'Your guardians receive instant notifications with your location and can communicate with responders on your behalf.',
    color: '#DBEAFE',
    iconColor: '#3B82F6',
  },
  {
    icon: 'map-pin',
    title: 'Safe Navigation',
    description: 'Get safe route recommendations based on real-time safety data and community reports from other users.',
    color: '#D1FAE5',
    iconColor: '#10B981',
  },
];

export default function TutorialScreen() {
  const [currentStep, setCurrentStep] = useState(0);

  const handleNext = () => {
    if (currentStep < tutorialSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      router.push('/(onboarding)/PermissionsScreen');
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    } else {
      router.back();
    }
  };

  const step = tutorialSteps[currentStep];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack}>
          <Feather name="arrow-left" size={20} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>How SafePath Works</Text>
        <View style={{ width: 20 }} />
      </View>

      <View style={styles.progressContainer}>
        {tutorialSteps.map((_, index) => (
          <View
            key={index}
            style={[
              styles.progressStep,
              { backgroundColor: index <= currentStep ? '#18181b' : '#e4e4e7' },
            ]}
          />
        ))}
      </View>

      <View style={styles.content}>
        <View style={styles.card}>
          <View style={[styles.iconContainer, { backgroundColor: step.color }]}>
            <Feather name={step.icon as any} size={40} color={step.iconColor} />
          </View>
          <Text style={styles.title}>{step.title}</Text>
          <Text style={styles.description}>{step.description}</Text>
        </View>
      </View>

      <Button onPress={handleNext} 
        style={styles.button}
        title={currentStep === tutorialSteps.length - 1 ? 'Finish' : 'Next'} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f4f5',
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 32,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  progressContainer: {
    flexDirection: 'row',
    marginBottom: 32,
  },
  progressStep: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 2,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    marginBottom: 16,
  },
  description: {
    color: '#71717a',
    textAlign: 'center',
    lineHeight: 22,
  },
  button: {
    marginTop: 32,
  },
});
