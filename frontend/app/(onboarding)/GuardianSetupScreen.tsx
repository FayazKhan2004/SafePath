import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Button } from '../../src/ui/components/Button';

interface Guardian {
  id: string;
  name: string;
  phone: string;
  relationship: string;
}

export default function GuardianSetupScreen() {
  const [guardians, setGuardians] = useState<Guardian[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newGuardian, setNewGuardian] = useState({
    name: '',
    phone: '',
    relationship: '',
  });

  const handleNext = () => {
    // Navigate to main app (tabs)
    router.replace('/(app)/(tabs)/Dashboard');
  };

  const handleBack = () => {
    router.back();
  };

  const addGuardian = () => {
    if (newGuardian.name && newGuardian.phone) {
      const guardian: Guardian = {
        id: Date.now().toString(),
        ...newGuardian,
      };
      setGuardians([...guardians, guardian]);
      setNewGuardian({ name: '', phone: '', relationship: '' });
      setShowAddForm(false);
    }
  };

  const removeGuardian = (id: string) => {
    setGuardians(guardians.filter(g => g.id !== id));
  };

  const canContinue = guardians.length >= 1;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack}>
          <Feather name="arrow-left" size={20} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Add Guardians</Text>
        <View style={{ width: 20 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.title}>Your Safety Network</Text>
          <Text style={styles.subtitle}>
            Add trusted contacts who will be notified during emergencies.
          </Text>
        </View>

        <FlatList
          data={guardians}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.guardianInfo}>
                <View style={styles.iconContainer}>
                  <Feather name="user" size={20} color="#18181b" />
                </View>
                <View>
                  <Text style={styles.guardianName}>{item.name}</Text>
                  <Text style={styles.guardianDetails}>
                    {item.relationship} • {item.phone}
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => removeGuardian(item.id)}>
                <Feather name="x" size={20} color="#71717a" />
              </TouchableOpacity>
            </View>
          )}
          ListFooterComponent={
            !showAddForm
              ? (
                <TouchableOpacity style={styles.addButton} onPress={() => setShowAddForm(true)}>
                  <Feather name="plus" size={20} color="#18181b" />
                  <Text style={styles.addButtonText}>Add Guardian</Text>
                </TouchableOpacity>
              )
              : null
          }
        />

        {showAddForm && (
          <View style={styles.form}>
            <TextInput
              style={styles.input}
              placeholder="Name"
              value={newGuardian.name}
              onChangeText={(text) => setNewGuardian({ ...newGuardian, name: text })}
            />
            <TextInput
              style={styles.input}
              placeholder="Phone Number"
              value={newGuardian.phone}
              onChangeText={(text) => setNewGuardian({ ...newGuardian, phone: text })}
              keyboardType="phone-pad"
            />
            <TextInput
              style={styles.input}
              placeholder="Relationship (e.g., Mom, Friend)"
              value={newGuardian.relationship}
              onChangeText={(text) => setNewGuardian({ ...newGuardian, relationship: text })}
            />
            <View style={styles.formButtons}>
              <Button onPress={() => setShowAddForm(false)} variant="ghost" title="Cancel" />
              <Button onPress={addGuardian} title="Add" />
            </View>
          </View>
        )}
      </View>

      <Button onPress={handleNext} disabled={!canContinue} 
        style={styles.button} title="Complete Setup" />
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
  content: {
    flex: 1,
  },
  heading: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    marginBottom: 8,
  },
  subtitle: {
    color: '#71717a',
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  guardianInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    backgroundColor: 'rgba(24, 24, 27, 0.1)',
    padding: 8,
    borderRadius: 9999,
    marginRight: 12,
  },
  guardianName: {
    fontWeight: '600',
  },
  guardianDetails: {
    fontSize: 12,
    color: '#71717a',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderStyle: 'dashed',
  },
  addButtonText: {
    marginLeft: 8,
    fontWeight: '600',
  },
  form: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
  },
  input: {
    backgroundColor: '#f4f4f5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  formButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  button: {
    marginTop: 32,
  },
});
