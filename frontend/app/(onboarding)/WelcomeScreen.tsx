import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../src/ui/components/Button';

export default function WelcomeScreen() {
  const handleNext = () => {
    router.push('/(onboarding)/TutorialScreen');
  };
  return (
    <LinearGradient
      colors={['#E0F7FA', '#E8EAF6']}
      style={styles.container}
    >
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <View style={styles.logoContainer}>
            <Feather name="shield" size={64} color="#FFFFFF" />
          </View>

          <Text style={styles.appName}>SafePath</Text>

          <Text style={styles.tagline}>
            Your safety, always one step ahead.
          </Text>

          <View style={styles.featuresContainer}>
            <View style={styles.feature}>
              <View style={[styles.featureIcon, { backgroundColor: '#D1FAE5' }]}>
                <Feather name="map-pin" size={24} color="#10B981" />
              </View>
              <Text style={styles.featureText}>Safe Routes</Text>
            </View>
            <View style={styles.feature}>
              <View style={[styles.featureIcon, { backgroundColor: '#DBEAFE' }]}>
                <Feather name="users" size={24} color="#3B82F6" />
              </View>
              <Text style={styles.featureText}>Guardians</Text>
            </View>
            <View style={styles.feature}>
              <View style={[styles.featureIcon, { backgroundColor: '#FEE2E2' }]}>
                <Feather name="bell" size={24} color="#EF4444" />
              </View>
              <Text style={styles.featureText}>SOS Alert</Text>
            </View>
          </View>
        </View>

        <View style={styles.footer}>
          <Button 
            onPress={handleNext}
            style={styles.button}
            title="Get Started"
          />
          <Text style={styles.footerText}>
            Join thousands who trust SafePath
          </Text>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    padding: 24,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    backgroundColor: '#18181b',
    borderRadius: 24,
    padding: 32,
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
  appName: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#18181b',
    marginBottom: 16,
  },
  tagline: {
    fontSize: 18,
    color: '#71717a',
    textAlign: 'center',
    marginBottom: 48,
    maxWidth: 300,
    lineHeight: 24,
  },
  featuresContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 16,
    marginBottom: 48,
  },
  feature: {
    alignItems: 'center',
    flex: 1, // Added flex to ensure equal spacing
  },
  featureIcon: {
    padding: 12,
    borderRadius: 9999,
    marginBottom: 8,
  },
  featureText: {
    fontSize: 12,
    color: '#71717a',
  },
  footer: {
    paddingHorizontal: 10,
    paddingBottom: 24,
  },
  button: {
    width: '100%',
    height: 56,
    borderRadius: 16,
  },
  footerText: {
    textAlign: 'center',
    fontSize: 12,
    color: '#71717a',
    marginTop: 16,
  },
});