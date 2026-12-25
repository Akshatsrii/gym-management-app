import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Card, EmptyState, Input } from '../../components';
import { useMembers } from '../../context/MemberContext';
import { DIET_TEMPLATES, DietTemplate } from '../../data/dietTemplates';
import { DietPlan, Member } from '../../data/types';
import { colors, radius, spacing, typography } from '../../theme';
import {
  buildDietPlanMessage,
  hasDietContent as hasDietPlanContent,
  sendEmailMessage,
  sendWhatsAppMessage,
} from '../../utils/messaging';

function hasDietContent(member: Member): boolean {
  return hasDietPlanContent(member.dietPlan);
}

export default function AdminDietPlansScreen() {
  const { memberId } = useLocalSearchParams<{ memberId?: string }>();
  const { members, updateDietPlan } = useMembers();

  const [selectedId, setSelectedId] = useState<string>(
    memberId ?? members[0]?.id ?? ''
  );
  const [pickerVisible, setPickerVisible] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');

  useEffect(() => {
    if (memberId) {
      setSelectedId(memberId);
    } else if (!selectedId && members[0]?.id) {
      setSelectedId(members[0].id);
    }
  }, [memberId, members, selectedId]);

  const selectedMember = members.find((m) => m.id === selectedId) ?? members[0];

  const [breakfast, setBreakfast] = useState('');
  const [lunch, setLunch] = useState('');
  const [snack, setSnack] = useState('');
  const [dinner, setDinner] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!selectedMember) return;
    setBreakfast(selectedMember.dietPlan.breakfast);
    setLunch(selectedMember.dietPlan.lunch);
    setSnack(selectedMember.dietPlan.snack);
    setDinner(selectedMember.dietPlan.dinner);
    setNotes(selectedMember.dietPlan.notes);
  }, [selectedMember?.id]);

  const filteredPickerMembers = members.filter((m) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) || m.phone.toLowerCase().includes(q)
    );
  });

  const applyTemplate = (template: DietTemplate) => {
    setBreakfast(template.dietPlan.breakfast);
    setLunch(template.dietPlan.lunch);
    setSnack(template.dietPlan.snack);
    setDinner(template.dietPlan.dinner);
    setNotes(template.dietPlan.notes);
  };

  const currentDraftDiet = (): DietPlan => ({
    breakfast: breakfast.trim(),
    lunch: lunch.trim(),
    snack: snack.trim(),
    dinner: dinner.trim(),
    notes: notes.trim(),
  });

  const handleSaveDiet = async () => {
    if (!selectedMember) return;

    setSaving(true);
    try {
      await updateDietPlan(selectedMember.id, currentDraftDiet());
      Alert.alert(
        'Diet Plan Saved',
        `Updated diet plan for ${selectedMember.name}.`
      );
    } catch (error) {
      Alert.alert(
        'Save Failed',
        error instanceof Error ? error.message : 'Unable to save diet plan.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleShareDietWhatsApp = () => {
    if (!selectedMember) return;
    const draft = currentDraftDiet();
    if (!hasDietPlanContent(draft)) {
      Alert.alert('Empty Diet Plan', 'Add at least one meal or note first.');
      return;
    }
    const msg = buildDietPlanMessage(
      selectedMember.name,
      selectedMember.plan,
      draft
    );
    return sendWhatsAppMessage(selectedMember.phone, selectedMember.name, msg);
  };

  const handleShareDietEmail = () => {
    if (!selectedMember) return;
    const draft = currentDraftDiet();
    if (!hasDietPlanContent(draft)) {
      Alert.alert('Empty Diet Plan', 'Add at least one meal or note first.');
      return;
    }
    const subject = `Your Gym Diet Plan - Lean & Fit Gym (${selectedMember.name})`;
    const body = buildDietPlanMessage(
      selectedMember.name,
      selectedMember.plan,
      draft
    );
    return sendEmailMessage(
      selectedMember.email,
      selectedMember.name,
      subject,
      body
    );
  };

  if (!selectedMember) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Stack.Screen options={{ title: 'Diet Plans' }} />
        <EmptyState
          title="No members yet"
          description="Add a member first to create a diet plan."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ title: 'Diet Plans' }} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Member Picker Card */}
          <Card
            style={styles.pickerCard}
            onPress={() => {
              setMemberSearch('');
              setPickerVisible(true);
            }}
          >
            <View style={styles.pickerRow}>
              <View style={styles.pickerInfo}>
                <Text style={styles.pickerLabel}>Selected Member</Text>
                <Text style={styles.pickerName}>{selectedMember.name}</Text>
                <Text style={styles.pickerMeta}>
                  {selectedMember.plan} • {selectedMember.phone}
                </Text>
              </View>
              <View style={styles.pickerRight}>
                <Badge
                  label={hasDietContent(selectedMember) ? 'Assigned' : 'Empty'}
                  variant={hasDietContent(selectedMember) ? 'accent' : 'muted'}
                />
                <Ionicons
                  name="chevron-down"
                  size={20}
                  color={colors.accent}
                />
              </View>
            </View>
          </Card>

          {/* Diet Form */}
          <Card style={styles.formCard}>
            <Text style={styles.formTitle}>Meal Schedule & Notes</Text>

            <Text style={styles.templateLabel}>Quick Templates (tap to fill)</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.templateRow}
            >
              {DIET_TEMPLATES.map((tpl) => (
                <Pressable
                  key={tpl.id}
                  style={styles.templateChip}
                  onPress={() => applyTemplate(tpl)}
                >
                  <Ionicons
                    name="flash-outline"
                    size={13}
                    color={colors.accent}
                  />
                  <Text style={styles.templateChipText}>{tpl.label}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <Input
              label="Breakfast"
              placeholder="e.g. 4 egg whites, oats with berries"
              value={breakfast}
              onChangeText={setBreakfast}
              multiline
            />

            <Input
              label="Lunch"
              placeholder="e.g. Grilled chicken, brown rice, salad"
              value={lunch}
              onChangeText={setLunch}
              multiline
            />

            <Input
              label="Snack"
              placeholder="e.g. Whey protein, almonds, green tea"
              value={snack}
              onChangeText={setSnack}
              multiline
            />

            <Input
              label="Dinner"
              placeholder="e.g. Grilled paneer/fish, sautéed veggies"
              value={dinner}
              onChangeText={setDinner}
              multiline
            />

            <Input
              label="Notes"
              placeholder="Hydration, macros, supplements, or coach tips"
              value={notes}
              onChangeText={setNotes}
              multiline
            />

            <Button
              title="Save Diet Plan"
              onPress={handleSaveDiet}
              loading={saving}
              fullWidth
            />

            <View style={styles.shareSection}>
              <Text style={styles.shareTitle}>Send Diet Plan to Member</Text>
              <View style={styles.shareRow}>
                <Button
                  title="WhatsApp"
                  size="sm"
                  variant="secondary"
                  leftIcon={
                    <Ionicons
                      name="logo-whatsapp"
                      size={16}
                      color={colors.accent}
                    />
                  }
                  onPress={handleShareDietWhatsApp}
                  style={styles.shareBtn}
                />
                <Button
                  title="Email"
                  size="sm"
                  variant="secondary"
                  leftIcon={
                    <Ionicons
                      name="mail-outline"
                      size={16}
                      color={colors.text}
                    />
                  }
                  onPress={handleShareDietEmail}
                  style={styles.shareBtn}
                />
              </View>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Member Picker Modal */}
      <Modal
        visible={pickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Card variant="elevated" style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={typography.heading}>Pick a Member</Text>
              <Pressable onPress={() => setPickerVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            <Input
              placeholder="Search member..."
              value={memberSearch}
              onChangeText={setMemberSearch}
              leftIcon={
                <Ionicons
                  name="search-outline"
                  size={18}
                  color={colors.muted}
                />
              }
            />

            <FlatList
              data={filteredPickerMembers}
              keyExtractor={(item) => item.id}
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={styles.emptySearchText}>
                  No members match "{memberSearch}"
                </Text>
              }
              renderItem={({ item }) => {
                const isSelected = item.id === selectedMember.id;
                return (
                  <Pressable
                    style={[
                      styles.pickerOption,
                      isSelected && styles.pickerOptionActive,
                    ]}
                    onPress={() => {
                      setSelectedId(item.id);
                      setPickerVisible(false);
                    }}
                  >
                    <View style={styles.pickerInfo}>
                      <Text style={styles.optionName}>{item.name}</Text>
                      <Text style={styles.optionMeta}>{item.plan}</Text>
                    </View>
                    <Badge
                      label={hasDietContent(item) ? 'Has Diet' : 'No Diet'}
                      variant={hasDietContent(item) ? 'accent' : 'muted'}
                    />
                  </Pressable>
                );
              }}
            />
          </Card>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  pickerCard: {
    borderColor: colors.accent,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  pickerInfo: {
    flex: 1,
  },
  pickerLabel: {
    ...typography.small,
    color: colors.accent,
    marginBottom: 2,
  },
  pickerName: {
    ...typography.subheading,
    fontSize: 17,
  },
  pickerMeta: {
    ...typography.caption,
    marginTop: 2,
  },
  pickerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  formCard: {
    padding: spacing.lg,
  },
  formTitle: {
    ...typography.subheading,
    marginBottom: spacing.sm,
  },
  templateLabel: {
    ...typography.small,
    marginBottom: spacing.xs + 2,
  },
  templateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  templateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
  },
  templateChipText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  shareSection: {
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  shareTitle: {
    ...typography.caption,
  },
  shareRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  shareBtn: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    maxHeight: '78%',
    gap: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pickerList: {
    maxHeight: 340,
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    marginBottom: spacing.sm,
  },
  pickerOptionActive: {
    borderColor: colors.accent,
  },
  optionName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  optionMeta: {
    ...typography.small,
    marginTop: 2,
  },
  emptySearchText: {
    ...typography.caption,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
});
