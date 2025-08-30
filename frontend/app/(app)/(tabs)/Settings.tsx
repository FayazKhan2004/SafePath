import { Feather } from '@expo/vector-icons';
import React, { useState } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View, Alert } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Button } from '../../../src/ui';
import { AuthService } from '../../../src/services/authService';

interface SettingsProps {
  navigation?: any;
}

export default function Settings({ navigation }: SettingsProps) {
  const router = useRouter();
  const authService = AuthService.getInstance();

  const [notifications, setNotifications] = useState({
    emergency: true,
    checkin: true,
    safety: true,
    guardian: true,
  });

  const [privacy, setPrivacy] = useState({
    shareLocation: true,
    anonymousReporting: false,
  });

  const [profile] = useState({
    name: 'Alex Thompson',
    email: 'alex@example.com',
    phone: '+1 (555) 123-4567',
    bloodType: 'O+',
    emergencyContact: 'Sarah Thompson',
  });

  const guardians = [
    { name: 'Sarah Thompson', relation: 'Mother', phone: '+1 (555) 234-5678' },
    { name: 'James Wilson', relation: 'Partner', phone: '+1 (555) 345-6789' },
  ];

  const handleSignOut = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await authService.logout();
              if (result.success) {
                router.replace('/(auth)/login');
              } else {
                Alert.alert('Error', 'Failed to sign out. Please try again.');
              }
            } catch (error) {
              console.error('Sign out error:', error);
              Alert.alert('Error', 'An error occurred while signing out.');
            }
          },
        },
      ]
    );
  };

  interface SettingRowProps {
    icon: string;
    title: string;
    subtitle?: string;
    rightComponent?: React.ReactNode;
    onPress?: () => void;
  }

  const SettingRow = ({ icon, title, subtitle, rightComponent, onPress }: SettingRowProps) => (
    <TouchableOpacity style={styles.settingRow} onPress={onPress}>
      <Feather name={icon as any} size={20} color="#71717a" style={styles.settingIcon} />
      <View style={styles.settingContent}>
        <Text style={styles.settingTitle}>{title}</Text>
        {subtitle && <Text style={styles.settingSubtitle}>{subtitle}</Text>}
      </View>
      {rightComponent}
    </TouchableOpacity>
  );

  interface SectionProps {
    title: string;
    children: React.ReactNode;
    delay?: number;
  }

  const Section = ({ title, children, delay = 0 }: SectionProps) => (
    <Animated.View entering={FadeInDown.delay(delay)} style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionContent}>
        {children}
      </View>
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Profile Section */}
        <Section title="Profile" delay={100}>
          <View style={styles.profileCard}>
            <View style={styles.profileAvatar}>
              <Feather name="user" size={32} color="#18181b" />
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{profile.name}</Text>
              <Text style={styles.profileEmail}>{profile.email}</Text>
            </View>
            <TouchableOpacity style={styles.editButton}>
              <Feather name="edit" size={16} color="#71717a" />
            </TouchableOpacity>
          </View>
          <View style={styles.profileDetails}>
            <View style={styles.profileDetailItem}>
              <Text style={styles.profileDetailLabel}>Phone</Text>
              <Text style={styles.profileDetailValue}>{profile.phone}</Text>
            </View>
            <View style={styles.profileDetailItem}>
              <Text style={styles.profileDetailLabel}>Blood Type</Text>
              <Text style={styles.profileDetailValue}>{profile.bloodType}</Text>
            </View>
          </View>
        </Section>

        {/* Emergency Info */}
        <Section title="Emergency Info" delay={200}>
          <SettingRow
            icon="users"
            title="Guardians"
            subtitle={`${guardians.length} contacts`}
            rightComponent={<Feather name="chevron-right" size={20} color="#71717a" />}
            onPress={() => {}}
          />
          <SettingRow
            icon="heart"
            title="Medical Info"
            subtitle="Blood type, allergies, conditions"
            rightComponent={<Feather name="chevron-right" size={20} color="#71717a" />}
            onPress={() => {}}
          />
        </Section>

        {/* Notifications */}
        <Section title="Notifications" delay={300}>
          <SettingRow
            icon="bell"
            title="Emergency Alerts"
            subtitle="Critical safety notifications"
            rightComponent={
              <Switch
                value={notifications.emergency}
                onValueChange={(value) => setNotifications({...notifications, emergency: value})}
                trackColor={{false: '#e4e4e7', true: '#22c55e'}}
                thumbColor={notifications.emergency ? '#ffffff' : '#71717a'}
              />
            }
          />
          <SettingRow
            icon="clock"
            title="Check-in Reminders"
            subtitle="Automated safety check-ins"
            rightComponent={
              <Switch
                value={notifications.checkin}
                onValueChange={(value) => setNotifications({...notifications, checkin: value})}
                trackColor={{false: '#e4e4e7', true: '#22c55e'}}
                thumbColor={notifications.checkin ? '#ffffff' : '#71717a'}
              />
            }
          />
          <SettingRow
            icon="shield"
            title="Safety Alerts"
            subtitle="Area safety updates"
            rightComponent={
              <Switch
                value={notifications.safety}
                onValueChange={(value) => setNotifications({...notifications, safety: value})}
                trackColor={{false: '#e4e4e7', true: '#22c55e'}}
                thumbColor={notifications.safety ? '#ffffff' : '#71717a'}
              />
            }
          />
        </Section>

        {/* Privacy & Security */}
        <Section title="Privacy & Security" delay={400}>
          <SettingRow
            icon="map-pin"
            title="Share Location"
            subtitle="Allow guardians to see your location"
            rightComponent={
              <Switch
                value={privacy.shareLocation}
                onValueChange={(value) => setPrivacy({...privacy, shareLocation: value})}
                trackColor={{false: '#e4e4e7', true: '#22c55e'}}
                thumbColor={privacy.shareLocation ? '#ffffff' : '#71717a'}
              />
            }
          />
          <SettingRow
            icon="eye-off"
            title="Anonymous Reporting"
            subtitle="Report incidents anonymously"
            rightComponent={
              <Switch
                value={privacy.anonymousReporting}
                onValueChange={(value) => setPrivacy({...privacy, anonymousReporting: value})}
                trackColor={{false: '#e4e4e7', true: '#22c55e'}}
                thumbColor={privacy.anonymousReporting ? '#ffffff' : '#71717a'}
              />
            }
          />
          <SettingRow
            icon="lock"
            title="App Lock"
            subtitle="Require biometric authentication"
            rightComponent={<Feather name="chevron-right" size={20} color="#71717a" />}
            onPress={() => {}}
          />
        </Section>

        {/* Support */}
        <Section title="Support" delay={500}>
          <SettingRow
            icon="help-circle"
            title="Help & FAQ"
            rightComponent={<Feather name="chevron-right" size={20} color="#71717a" />}
            onPress={() => {}}
          />
          <SettingRow
            icon="message-circle"
            title="Contact Support"
            rightComponent={<Feather name="chevron-right" size={20} color="#71717a" />}
            onPress={() => {}}
          />
          <SettingRow
            icon="info"
            title="About SafePath"
            subtitle="Version 1.0.0"
            rightComponent={<Feather name="chevron-right" size={20} color="#71717a" />}
            onPress={() => {}}
          />
        </Section>

        {/* Logout */}
        <View style={styles.logoutSection}>
          <Button 
            title="Sign Out"
            onPress={handleSignOut}
            variant="danger" 
            style={styles.logoutButton}
            icon={<Feather name="log-out" size={16} color="#ffffff" style={{marginRight: 8}} />}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f4f5',
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 24,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
    color: '#18181b',
  },
  sectionContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    marginBottom: 16,
  },
  profileAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(24, 24, 27, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#18181b',
  },
  profileEmail: {
    fontSize: 14,
    color: '#71717a',
    marginTop: 2,
  },
  editButton: {
    padding: 8,
    backgroundColor: '#f4f4f5',
    borderRadius: 8,
  },
  profileDetails: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
  },
  profileDetailItem: {
    flex: 1,
  },
  profileDetailLabel: {
    fontSize: 12,
    color: '#71717a',
    marginBottom: 4,
  },
  profileDetailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#18181b',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  settingIcon: {
    marginRight: 12,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#18181b',
  },
  settingSubtitle: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 2,
  },
  logoutSection: {
    marginTop: 32,
    marginBottom: 32,
  },
  logoutButton: {
    backgroundColor: '#ef4444',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
