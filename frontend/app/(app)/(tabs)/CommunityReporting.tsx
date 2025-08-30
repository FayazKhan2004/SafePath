import { Feather } from '@expo/vector-icons';
import LottieView from 'lottie-react-native';
import { useState } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Button } from '../../../src/ui';

export default function CommunityReporting() {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const incidentCategories = [
    {
      id: 'harassment',
      name: 'Harassment',
      icon: 'eye',
      color: '#FEE2E2',
      iconColor: '#EF4444',
      description: 'Unwanted attention or threatening behavior',
    },
    {
      id: 'dark-spot',
      name: 'Dark Spot',
      icon: 'alert-triangle',
      color: '#FFEDD5',
      iconColor: '#F97316',
      description: 'Poorly lit area that feels unsafe',
    },
    {
      id: 'suspicious',
      name: 'Suspicious Activity',
      icon: 'users',
      color: '#FFEDD5',
      iconColor: '#F97316',
      description: 'Unusual or concerning behavior',
    },
    {
      id: 'theft',
      name: 'Theft',
      icon: 'truck',
      color: '#F3E8FF',
      iconColor: '#8B5CF6',
      description: 'Stolen items or robbery attempts',
    },
  ];

  const recentReports = [
    {
      category: 'Dark Spot',
      location: '5th Street & Oak Ave',
      time: '2 hours ago',
      verified: true,
      verifications: 3,
    },
    {
      category: 'Harassment',
      location: 'Central Park',
      time: '4 hours ago',
      verified: true,
      verifications: 2,
    },
    {
      category: 'Suspicious Activity',
      location: 'Metro Station',
      time: '6 hours ago',
      verified: false,
      verifications: 1,
    },
  ];

  const submitReport = () => {
    if (selectedCategory && description) {
      setSubmitted(true);
      setTimeout(() => setSubmitted(false), 3000);
    }
  };

  if (submitted) {
    return (
      <View style={styles.submittedContainer}>
        <Animated.View entering={FadeIn} style={styles.submittedCard}>
          <LottieView
            source={require('../../../assets/animations/success.json')}
            autoPlay
            loop={false}
            style={styles.successLottie}
          />
          <Text style={styles.submittedTitle}>Report Submitted</Text>
          <Text style={styles.submittedText}>
            Thank you for helping keep our community safe. Your report has been sent to local authorities and will help other users.
          </Text>
          <Button 
            title="Submit Another Report"
            onPress={() => setSubmitted(false)} 
            style={styles.submitAnotherButton}
          />
        </Animated.View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.delay(100)} style={styles.header}>
          <Text style={styles.title}>Report an Incident</Text>
          <Text style={styles.subtitle}>Help keep your community safe by reporting incidents</Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
          <Text style={styles.sectionTitle}>What happened?</Text>
          <View style={styles.categoriesGrid}>
            {incidentCategories.map((category, index) => (
              <TouchableOpacity
                key={category.id}
                style={[
                  styles.categoryCard,
                  selectedCategory === category.id && styles.selectedCategoryCard,
                ]}
                onPress={() => setSelectedCategory(category.id)}
              >
                <View style={[styles.categoryIcon, { backgroundColor: category.color }]}>
                  <Feather name={category.icon as any} size={24} color={category.iconColor} />
                </View>
                <Text style={styles.categoryName}>{category.name}</Text>
                <Text style={styles.categoryDescription}>{category.description}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Animated.View>

        {selectedCategory && (
          <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
            <Text style={styles.sectionTitle}>Additional Details</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Describe what happened, when, and any other relevant details..."
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
            />
            
            <View style={styles.actionButtons}>
              <TouchableOpacity style={styles.actionButton}>
                <Feather name="camera" size={20} color="#71717a" />
                <Text style={styles.actionButtonText}>Add Photo</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionButton}>
                <Feather name="map-pin" size={20} color="#71717a" />
                <Text style={styles.actionButtonText}>Add Location</Text>
              </TouchableOpacity>
            </View>

            <Button 
              title="Submit Report"
              onPress={submitReport}
              disabled={!description.trim()}
              style={styles.submitButton}
            />
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.delay(400)} style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Community Reports</Text>
          {recentReports.map((report, index) => (
            <View key={index} style={styles.reportCard}>
              <View style={styles.reportHeader}>
                <Text style={styles.reportCategory}>{report.category}</Text>
                {report.verified && (
                  <View style={styles.verifiedBadge}>
                    <Feather name="check" size={10} color="#ffffff" />
                    <Text style={styles.verifiedText}>Verified</Text>
                  </View>
                )}
              </View>
              <Text style={styles.reportLocation}>{report.location}</Text>
              <View style={styles.reportFooter}>
                <Text style={styles.reportTime}>{report.time}</Text>
                <Text style={styles.reportVerifications}>
                  {report.verifications} verification{report.verifications !== 1 ? 's' : ''}
                </Text>
              </View>
            </View>
          ))}
        </Animated.View>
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
  header: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#18181b',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#71717a',
    textAlign: 'center',
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#18181b',
    marginBottom: 16,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  categoryCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    alignItems: 'center',
  },
  selectedCategoryCard: {
    borderWidth: 2,
    borderColor: '#18181b',
  },
  categoryIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  categoryName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#18181b',
    marginBottom: 4,
    textAlign: 'center',
  },
  categoryDescription: {
    fontSize: 12,
    color: '#71717a',
    textAlign: 'center',
  },
  textInput: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    fontSize: 16,
    color: '#18181b',
    height: 120,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  actionButtons: {
    flexDirection: 'row',
    marginBottom: 24,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginRight: 12,
  },
  actionButtonText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#71717a',
  },
  submitButton: {
    backgroundColor: '#18181b',
  },
  reportCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  reportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  reportCategory: {
    fontSize: 16,
    fontWeight: '600',
    color: '#18181b',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#22c55e',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  verifiedText: {
    fontSize: 10,
    color: '#ffffff',
    marginLeft: 4,
  },
  reportLocation: {
    fontSize: 14,
    color: '#71717a',
    marginBottom: 8,
  },
  reportFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reportTime: {
    fontSize: 12,
    color: '#71717a',
  },
  reportVerifications: {
    fontSize: 12,
    color: '#71717a',
  },
  submittedContainer: {
    flex: 1,
    backgroundColor: '#f4f4f5',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  submittedCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    width: '100%',
  },
  successLottie: {
    width: 120,
    height: 120,
    marginBottom: 16,
  },
  submittedTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#18181b',
    marginBottom: 12,
  },
  submittedText: {
    fontSize: 16,
    color: '#71717a',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  submitAnotherButton: {
    width: '100%',
  },
});
