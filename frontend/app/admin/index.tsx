import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BrandIcon,
  Button,
  Card,
  DashboardSidebar,
  Input,
  PaymentDonutChart,
  PaymentModeSelector,
  SidebarKey,
  SparklineGraphic,
} from '../../components';
import { useMembers } from '../../context/MemberContext';
import { Member, PaymentMode } from '../../data/types';
import { colors, radius, spacing, typography } from '../../theme';
import {
  formatDisplayDate,
  getDaysRemaining,
  getMembershipStatus,
  toISODate,
} from '../../utils/date';
import {
  getMemberPaymentBreakdown,
  getPendingAmount,
} from '../../utils/member';
import {
  buildCompleteSummaryMessage,
  sendEmailMessage,
  sendWhatsAppMessage,
} from '../../utils/messaging';
import { sanitizeNumericInput } from '../../utils/validation';

type TableFilter = 'all' | 'paid' | 'unpaid' | 'upi' | 'cash';
type TimeframeKey = '30d' | '7d' | 'all';

const TIMEFRAME_LABELS: Record<TimeframeKey, string> = {
  '30d': 'Last 30 Days',
  '7d': 'Last 7 Days',
  all: 'All Time',
};

const PAGE_SIZE = 5;

export default function AdminDashboardScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const isTabletOrDesktop = width >= 680;

  const { members, payments, recordPayment, getPaymentsForMember } =
    useMembers();

  const [searchQuery, setSearchQuery] = useState('');
  const [tableFilter, setTableFilter] = useState<TableFilter>('all');
  const [timeframe, setTimeframe] = useState<TimeframeKey>('30d');
  const [currentPage, setCurrentPage] = useState(1);

  // Inline Collect Payment modal state
  const [payMember, setPayMember] = useState<Member | null>(null);
  const [payAmountText, setPayAmountText] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('UPI');
  const [payError, setPayError] = useState<string | undefined>();
  const [paySaving, setPaySaving] = useState(false);

  const cycleTimeframe = () => {
    setTimeframe((prev) =>
      prev === '30d' ? '7d' : prev === '7d' ? 'all' : '30d'
    );
  };

  const handleSidebarSelect = (key: SidebarKey) => {
    switch (key) {
      case 'dashboard':
      case 'customers':
        setTableFilter('all');
        setSearchQuery('');
        setCurrentPage(1);
        break;
      case 'payments':
        router.push('/admin/payments');
        break;
      case 'diet-plans':
        router.push('/admin/diet-plans');
        break;
      case 'reminders':
        router.push('/admin/reminders');
        break;
      case 'settings':
        router.push('/admin/profile');
        break;
    }
  };

  // Enrich each member with payment breakdown once
  const enrichedMembers = useMemo(() => {
    return members.map((member) => {
      const memberPayments = payments.filter((p) => p.memberId === member.id);
      const breakdown = getMemberPaymentBreakdown(member.id, memberPayments);
      const due = getPendingAmount(member);
      const isPaid = due === 0;
      const modeLabel =
        breakdown.upiPaid > 0 && breakdown.cashPaid > 0
          ? 'UPI + Cash'
          : breakdown.upiPaid > 0
            ? 'UPI'
            : breakdown.cashPaid > 0
              ? 'Cash'
              : '-';

      return {
        member,
        due,
        isPaid,
        upiPaid: breakdown.upiPaid,
        cashPaid: breakdown.cashPaid,
        modeLabel,
      };
    });
  }, [members, payments]);

  const stats = useMemo(() => {
    let paidCount = 0;
    let unpaidCount = 0;
    let upiMemberCount = 0;
    let cashMemberCount = 0;
    let totalCollected = 0;
    let totalPending = 0;
    let reminderCount = 0;

    for (const item of enrichedMembers) {
      if (item.isPaid) paidCount += 1;
      else unpaidCount += 1;

      if (item.upiPaid > 0) upiMemberCount += 1;
      if (item.cashPaid > 0) cashMemberCount += 1;

      totalCollected += item.member.amountPaid;
      totalPending += item.due;

      const status = getMembershipStatus(item.member.expiryDate);
      if (status === 'expiring' || status === 'expired' || item.due > 0) {
        reminderCount += 1;
      }
    }

    let upiCollected = 0;
    let cashCollected = 0;
    for (const p of payments) {
      if (p.mode === 'UPI') upiCollected += p.amount;
      else cashCollected += p.amount;
    }

    const modeSum = upiCollected + cashCollected;
    const upiPct = modeSum > 0 ? Math.round((upiCollected / modeSum) * 100) : 0;
    const cashPct = modeSum > 0 ? Math.max(0, 100 - upiPct) : 0;

    return {
      total: enrichedMembers.length,
      paidCount,
      unpaidCount,
      upiMemberCount,
      cashMemberCount,
      totalCollected,
      totalPending,
      upiCollected,
      cashCollected,
      upiPct,
      cashPct,
      reminderCount,
    };
  }, [enrichedMembers, payments]);

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const digitQuery = query.replace(/\D/g, '');

    return enrichedMembers.filter((row) => {
      if (tableFilter === 'paid' && !row.isPaid) return false;
      if (tableFilter === 'unpaid' && row.isPaid) return false;
      if (tableFilter === 'upi' && row.upiPaid <= 0) return false;
      if (tableFilter === 'cash' && row.cashPaid <= 0) return false;

      if (!query) return true;
      const nameMatch = row.member.name.toLowerCase().includes(query);
      const localDigits = row.member.phone.replace(/\D/g, '').slice(-10);
      const phoneMatch =
        (query.startsWith('+') &&
          row.member.phone.toLowerCase().includes(query)) ||
        (digitQuery.length > 0 && localDigits.includes(digitQuery));
      return nameMatch || phoneMatch;
    });
  }, [enrichedMembers, searchQuery, tableFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  // Recent Activity derived from actual payments & members
  const recentActivity = useMemo(() => {
    const items: {
      id: string;
      type: 'payment' | 'member' | 'due';
      text: string;
      dateLabel: string;
      sortDate: string;
    }[] = [];

    for (const p of payments) {
      const m = members.find((mem) => mem.id === p.memberId);
      items.push({
        id: `act-pay-${p.id}`,
        type: 'payment',
        text: `Payment received from ${m?.name ?? 'Member'} (₹${p.amount.toLocaleString('en-IN')} via ${p.mode})`,
        dateLabel: formatDisplayDate(p.date),
        sortDate: p.createdAt || p.date,
      });
    }

    for (const m of members) {
      items.push({
        id: `act-mem-${m.id}`,
        type: 'member',
        text: `Member added: ${m.name} (${m.plan})`,
        dateLabel: formatDisplayDate(m.startDate),
        sortDate: m.createdAt || m.startDate,
      });
    }

    return items
      .sort((a, b) => b.sortDate.localeCompare(a.sortDate))
      .slice(0, 3);
  }, [members, payments]);

  // Upcoming Reminders derived from expiring, expired, or due members
  const upcomingReminders = useMemo(() => {
    return enrichedMembers
      .filter((row) => {
        const st = getMembershipStatus(row.member.expiryDate);
        return st === 'expired' || st === 'expiring' || row.due > 0;
      })
      .sort((a, b) => a.member.expiryDate.localeCompare(b.member.expiryDate))
      .slice(0, 3)
      .map((row) => {
        const st = getMembershipStatus(row.member.expiryDate);
        const daysLeft = getDaysRemaining(row.member.expiryDate);
        const label =
          row.due > 0
            ? `${row.member.name} – Payment Due (₹${row.due.toLocaleString('en-IN')})`
            : st === 'expired'
              ? `${row.member.name} – Expired`
              : `${row.member.name} – Expiring (${daysLeft}d)`;
        return {
          id: row.member.id,
          label,
          dateLabel: formatDisplayDate(row.member.expiryDate),
          urgent: st === 'expired' || row.due > 0,
        };
      });
  }, [enrichedMembers]);

  const handleQuickWhatsApp = (member: Member) =>
    sendWhatsAppMessage(
      member.phone,
      member.name,
      buildCompleteSummaryMessage(member)
    );

  const handleQuickEmail = (member: Member) =>
    sendEmailMessage(
      member.email,
      member.name,
      `Gym Plan & Diet Summary - Lean & Fit Gym (${member.name})`,
      buildCompleteSummaryMessage(member)
    );

  const openQuickPayModal = (member: Member) => {
    const due = getPendingAmount(member);
    if (due <= 0) {
      router.push({
        pathname: '/admin/member/[id]',
        params: { id: member.id },
      });
      return;
    }
    setPayMember(member);
    setPayAmountText(String(due));
    setPayMode('UPI');
    setPayError(undefined);
  };

  const closeQuickPayModal = () => {
    if (paySaving) return;
    setPayMember(null);
    setPayError(undefined);
  };

  const handleConfirmQuickPay = async () => {
    if (!payMember) return;
    const due = getPendingAmount(payMember);
    const parsed = Number(payAmountText);

    if (!payAmountText.trim() || Number.isNaN(parsed) || parsed <= 0) {
      setPayError('Enter an amount greater than 0');
      return;
    }
    if (parsed > due) {
      setPayError(
        `Amount cannot exceed due (₹${due.toLocaleString('en-IN')})`
      );
      return;
    }

    setPaySaving(true);
    try {
      await recordPayment({
        memberId: payMember.id,
        amount: parsed,
        date: toISODate(new Date()),
        mode: payMode,
      });

      const remaining = Math.max(0, due - parsed);
      const targetName = payMember.name;
      setPayMember(null);
      setPayError(undefined);
      Alert.alert(
        'Payment Recorded',
        remaining === 0
          ? `₹${parsed.toLocaleString('en-IN')} (${payMode}) collected from ${targetName}. Status is now Paid.`
          : `₹${parsed.toLocaleString('en-IN')} (${payMode}) collected from ${targetName}. Remaining due: ₹${remaining.toLocaleString('en-IN')}.`
      );
    } catch (error) {
      Alert.alert(
        'Payment Failed',
        error instanceof Error ? error.message : 'Unable to record payment.'
      );
    } finally {
      setPaySaving(false);
    }
  };

  const activeDue = payMember ? getPendingAmount(payMember) : 0;
  const activeBreakdown = payMember
    ? getMemberPaymentBreakdown(payMember.id, getPaymentsForMember(payMember.id))
    : { upiPaid: 0, cashPaid: 0, latestMode: null };
  const enteredPay = Math.max(0, Number(payAmountText) || 0);
  const remainingAfterPay = Math.max(0, activeDue - enteredPay);

  const filterChips: { key: TableFilter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: stats.total },
    { key: 'paid', label: 'Paid', count: stats.paidCount },
    { key: 'unpaid', label: 'Unpaid', count: stats.unpaidCount },
    { key: 'upi', label: 'UPI', count: stats.upiMemberCount },
    { key: 'cash', label: 'Cash', count: stats.cashMemberCount },
  ];

  const startIndex = filteredRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(filteredRows.length, safePage * PAGE_SIZE);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.shell}>
        {isDesktop ? (
          <DashboardSidebar
            activeKey="dashboard"
            reminderCount={stats.reminderCount}
            onSelect={handleSidebarSelect}
            onPressProfile={() => router.push('/admin/profile')}
          />
        ) : null}

        <View style={styles.mainColumn}>
          {/* Top Search & Action Bar */}
          <View style={styles.topHeader}>
            {!isDesktop ? (
              <Image
                source={require('../../assets/gym-logo.jpg')}
                style={styles.mobileBrandLogo}
                resizeMode="cover"
              />
            ) : null}

            <View style={styles.topSearchWrap}>
              <Ionicons name="search-outline" size={16} color={colors.muted} />
              <TextInput
                style={styles.topSearchInput}
                placeholder="Search customers by name or phone..."
                placeholderTextColor={colors.muted}
                value={searchQuery}
                onChangeText={(t) => {
                  setSearchQuery(t);
                  setCurrentPage(1);
                }}
              />
              {searchQuery.length > 0 ? (
                <Pressable
                  onPress={() => {
                    setSearchQuery('');
                    setCurrentPage(1);
                  }}
                  hitSlop={8}
                >
                  <Ionicons
                    name="close-circle"
                    size={16}
                    color={colors.muted}
                  />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.topRightIcons}>
              <Pressable
                style={({ pressed }) => [
                  styles.topIconBtn,
                  pressed && styles.pressed,
                ]}
                onPress={() => router.push('/admin/reminders')}
                accessibilityLabel="Reminders"
              >
                <Ionicons
                  name="notifications-outline"
                  size={19}
                  color={colors.text}
                />
                {stats.reminderCount > 0 ? (
                  <View style={styles.notifDot} />
                ) : null}
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.topAvatarBtn,
                  pressed && styles.pressed,
                ]}
                onPress={() => router.push('/admin/profile')}
                accessibilityLabel="Owner Profile"
              >
                <View style={styles.topAvatarInner}>
                  <Text style={styles.topAvatarText}>G</Text>
                </View>
              </Pressable>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={styles.workspaceScroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Mobile quick navigation pills */}
            {!isDesktop ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.mobileNavStrip}
              >
                <Pressable
                  style={[styles.mobileNavPill, styles.mobileNavActive]}
                  onPress={() => setTableFilter('all')}
                >
                  <Ionicons name="home" size={14} color={colors.accentText} />
                  <Text style={styles.mobileNavTextActive}>Dashboard</Text>
                </Pressable>
                <Pressable
                  style={styles.mobileNavPill}
                  onPress={() => router.push('/admin/payments')}
                >
                  <Ionicons
                    name="card-outline"
                    size={14}
                    color={colors.text}
                  />
                  <Text style={styles.mobileNavText}>Payments</Text>
                </Pressable>
                <Pressable
                  style={styles.mobileNavPill}
                  onPress={() => router.push('/admin/diet-plans')}
                >
                  <Ionicons
                    name="restaurant-outline"
                    size={14}
                    color={colors.text}
                  />
                  <Text style={styles.mobileNavText}>Diet Plans</Text>
                </Pressable>
                <Pressable
                  style={styles.mobileNavPill}
                  onPress={() => router.push('/admin/reminders')}
                >
                  <Ionicons
                    name="notifications-outline"
                    size={14}
                    color={colors.text}
                  />
                  <Text style={styles.mobileNavText}>
                    Reminders ({stats.reminderCount})
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.mobileNavPill}
                  onPress={() => router.push('/admin/profile')}
                >
                  <Ionicons
                    name="settings-outline"
                    size={14}
                    color={colors.text}
                  />
                  <Text style={styles.mobileNavText}>Settings</Text>
                </Pressable>
              </ScrollView>
            ) : null}

            {/* Welcome Hero Banner (exact cropped dumbbell graphic on right, no personal name) */}
            <View style={styles.heroBanner}>
              <Image
                source={require('../../assets/banner-dumbbell.jpg')}
                style={styles.heroRightImage}
                resizeMode="cover"
              />
              <View style={styles.heroOverlay}>
                <View style={styles.heroLeft}>
                  <View style={styles.heroTitleRow}>
                    <Ionicons
                      name="fitness"
                      size={22}
                      color={colors.accent}
                    />
                    <Text style={styles.heroTitle}>
                      Welcome back, Gym Owner!
                    </Text>
                  </View>
                  <Text style={styles.heroSubtitle}>
                    Your gym is on track. Keep going!
                  </Text>
                </View>

                <Pressable
                  onPress={cycleTimeframe}
                  style={({ pressed }) => [
                    styles.timeframeBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={14}
                    color={colors.text}
                  />
                  <Text style={styles.timeframeText}>
                    {TIMEFRAME_LABELS[timeframe]}
                  </Text>
                  <Ionicons
                    name="chevron-down"
                    size={14}
                    color={colors.muted}
                  />
                </Pressable>
              </View>
            </View>

            {/* 4 Top KPI Cards */}
            <View
              style={[
                styles.kpiGrid,
                !isTabletOrDesktop && styles.kpiGridMobile,
              ]}
            >
              {/* KPI 1: Total Customers */}
              <View
                style={[
                  styles.kpiCard,
                  !isTabletOrDesktop && styles.kpiCardHalf,
                ]}
              >
                <View style={styles.kpiRow}>
                  <View style={[styles.kpiIconBox, styles.kpiGreenBg]}>
                    <Ionicons name="people" size={18} color="#4ADE80" />
                  </View>
                  <View style={styles.kpiTextCol}>
                    <Text style={styles.kpiValue}>{stats.total}</Text>
                    <Text style={styles.kpiLabel} numberOfLines={1}>
                      Total Customers
                    </Text>
                  </View>
                  <SparklineGraphic color="#4ADE80" active={stats.total > 0} />
                </View>
              </View>

              {/* KPI 2: Paid Members */}
              <View
                style={[
                  styles.kpiCard,
                  !isTabletOrDesktop && styles.kpiCardHalf,
                ]}
              >
                <View style={styles.kpiRow}>
                  <View style={[styles.kpiIconBox, styles.kpiLimeBg]}>
                    <Ionicons
                      name="checkmark-circle"
                      size={18}
                      color={colors.accent}
                    />
                  </View>
                  <View style={styles.kpiTextCol}>
                    <Text style={styles.kpiValue}>{stats.paidCount}</Text>
                    <Text style={styles.kpiLabel} numberOfLines={1}>
                      Paid Members
                    </Text>
                  </View>
                  <SparklineGraphic
                    color={colors.accent}
                    active={stats.paidCount > 0}
                  />
                </View>
              </View>

              {/* KPI 3: Unpaid Members */}
              <View
                style={[
                  styles.kpiCard,
                  !isTabletOrDesktop && styles.kpiCardHalf,
                ]}
              >
                <View style={styles.kpiRow}>
                  <View style={[styles.kpiIconBox, styles.kpiAmberBg]}>
                    <Ionicons
                      name="alert-circle"
                      size={18}
                      color={colors.warning}
                    />
                  </View>
                  <View style={styles.kpiTextCol}>
                    <Text style={styles.kpiValue}>{stats.unpaidCount}</Text>
                    <Text style={styles.kpiLabel} numberOfLines={1}>
                      Unpaid Members
                    </Text>
                  </View>
                  <SparklineGraphic
                    color={colors.warning}
                    active={stats.unpaidCount > 0}
                  />
                </View>
              </View>

              {/* KPI 4: Total Revenue */}
              <View
                style={[
                  styles.kpiCard,
                  !isTabletOrDesktop && styles.kpiCardHalf,
                ]}
              >
                <View style={styles.kpiRow}>
                  <View style={[styles.kpiIconBox, styles.kpiPurpleBg]}>
                    <Ionicons name="card" size={18} color="#818CF8" />
                  </View>
                  <View style={styles.kpiTextCol}>
                    <Text
                      style={styles.kpiValue}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      ₹{stats.totalCollected.toLocaleString('en-IN')}
                    </Text>
                    <Text style={styles.kpiLabel} numberOfLines={1}>
                      Total Revenue
                    </Text>
                  </View>
                  <SparklineGraphic
                    color="#818CF8"
                    active={stats.totalCollected > 0}
                  />
                </View>
              </View>
            </View>

            {/* Main 2-Column Content Row (Customers Table + Right Summary) */}
            <View
              style={[
                styles.mainGrid,
                !isDesktop && styles.mainGridStacked,
              ]}
            >
              {/* Left Panel: Customers Table */}
              <Card
                style={[styles.customersCard, isDesktop && styles.customersWide]}
              >
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleGroup}>
                    <Ionicons
                      name="people"
                      size={19}
                      color={colors.accent}
                    />
                    <Text style={styles.sectionTitle}>Customers</Text>
                  </View>

                  <Pressable
                    onPress={() => router.push('/admin/member-form')}
                    style={({ pressed }) => [
                      styles.addCustomerBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name="add"
                      size={16}
                      color={colors.accentText}
                    />
                    <Text style={styles.addCustomerText}>Add Customer</Text>
                  </Pressable>
                </View>

                {/* Inline Table Search */}
                <View style={styles.innerSearchWrap}>
                  <Ionicons
                    name="search-outline"
                    size={16}
                    color={colors.muted}
                  />
                  <TextInput
                    style={styles.innerSearchInput}
                    placeholder="Search by name or phone..."
                    placeholderTextColor={colors.muted}
                    value={searchQuery}
                    onChangeText={(t) => {
                      setSearchQuery(t);
                      setCurrentPage(1);
                    }}
                  />
                </View>

                {/* Filter Pills (All / Paid / Unpaid / UPI / Cash) */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterChipsRow}
                >
                  {filterChips.map((chip) => {
                    const active = tableFilter === chip.key;
                    return (
                      <Pressable
                        key={chip.key}
                        onPress={() => {
                          setTableFilter(chip.key);
                          setCurrentPage(1);
                        }}
                        style={[
                          styles.filterChip,
                          active && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            active && styles.filterChipTextActive,
                          ]}
                        >
                          {chip.label} ({chip.count})
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {/* Customers Data Table */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.tableScrollContainer}
                >
                  <View style={styles.tableWrap}>
                    {/* Table Header */}
                    <View style={styles.tableHeaderRow}>
                      <Text style={[styles.th, styles.colIdx]}>#</Text>
                      <Text style={[styles.th, styles.colName]}>Name</Text>
                      <Text style={[styles.th, styles.colPhone]}>Phone</Text>
                      <Text style={[styles.th, styles.colPlan]}>Plan</Text>
                      <Text style={[styles.th, styles.colAmount]}>Amount</Text>
                      <Text style={[styles.th, styles.colStatus]}>Status</Text>
                      <Text style={[styles.th, styles.colMode]}>
                        Payment Mode
                      </Text>
                      <Text style={[styles.th, styles.colAction]}>Action</Text>
                    </View>

                    {/* Table Body */}
                    {paginatedRows.length === 0 ? (
                      <View style={styles.emptyTableBox}>
                        <Ionicons
                          name="people-outline"
                          size={28}
                          color={colors.muted}
                        />
                        <Text style={styles.emptyTableTitle}>
                          {stats.total === 0
                            ? 'No customers added yet'
                            : 'No matching customers'}
                        </Text>
                        <Text style={styles.emptyTableSub}>
                          {stats.total === 0
                            ? 'All metrics are at 0. Click "+ Add Customer" or connect backend to populate.'
                            : 'Try changing the search query or filter pill above.'}
                        </Text>
                      </View>
                    ) : (
                      paginatedRows.map((row, idx) => {
                        const rowNum = (safePage - 1) * PAGE_SIZE + idx + 1;
                        return (
                          <View key={row.member.id} style={styles.tableRow}>
                            <Text style={[styles.td, styles.colIdx]}>
                              {rowNum}
                            </Text>

                            <Pressable
                              style={styles.colName}
                              onPress={() =>
                                router.push({
                                  pathname: '/admin/member/[id]',
                                  params: { id: row.member.id },
                                })
                              }
                            >
                              <Text
                                style={styles.nameLink}
                                numberOfLines={1}
                              >
                                {row.member.name}
                              </Text>
                            </Pressable>

                            <Text
                              style={[styles.td, styles.colPhone]}
                              numberOfLines={1}
                            >
                              {row.member.phone}
                            </Text>

                            <Text
                              style={[styles.td, styles.colPlan]}
                              numberOfLines={1}
                            >
                              {row.member.plan}
                            </Text>

                            <View style={styles.colAmount}>
                              <Text style={styles.amountText}>
                                ₹{row.member.amountPaid.toLocaleString('en-IN')}
                              </Text>
                              {row.due > 0 ? (
                                <Text style={styles.dueSubText}>
                                  ₹{row.due.toLocaleString('en-IN')} due
                                </Text>
                              ) : null}
                            </View>

                            <View style={styles.colStatus}>
                              <Pressable
                                onPress={() => openQuickPayModal(row.member)}
                                style={[
                                  styles.statusPill,
                                  row.isPaid
                                    ? styles.statusPaid
                                    : styles.statusUnpaid,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.statusPillText,
                                    row.isPaid
                                      ? styles.statusPaidText
                                      : styles.statusUnpaidText,
                                  ]}
                                >
                                  {row.isPaid ? 'Paid' : 'Unpaid'}
                                </Text>
                              </Pressable>
                            </View>

                            <View style={styles.colMode}>
                              <View style={styles.modePill}>
                                <Text style={styles.modePillText}>
                                  {row.modeLabel}
                                </Text>
                              </View>
                            </View>

                            <View style={[styles.colAction, styles.actionIcons]}>
                              <Pressable
                                onPress={() => handleQuickWhatsApp(row.member)}
                                hitSlop={6}
                                style={({ pressed }) => [
                                  styles.actionIconBtn,
                                  pressed && styles.pressed,
                                ]}
                                accessibilityLabel="WhatsApp"
                              >
                                <BrandIcon brand="whatsapp" size={18} />
                              </Pressable>

                              <Pressable
                                onPress={() => handleQuickEmail(row.member)}
                                hitSlop={6}
                                style={({ pressed }) => [
                                  styles.actionIconBtn,
                                  pressed && styles.pressed,
                                ]}
                                accessibilityLabel="Gmail"
                              >
                                <BrandIcon brand="gmail" size={18} />
                              </Pressable>

                              <Pressable
                                onPress={() =>
                                  router.push({
                                    pathname: '/admin/member/[id]',
                                    params: { id: row.member.id },
                                  })
                                }
                                hitSlop={6}
                                style={({ pressed }) => [
                                  styles.actionIconBtn,
                                  pressed && styles.pressed,
                                ]}
                                accessibilityLabel="Details"
                              >
                                <Ionicons
                                  name="ellipsis-vertical"
                                  size={16}
                                  color={colors.muted}
                                />
                              </Pressable>
                            </View>
                          </View>
                        );
                      })
                    )}
                  </View>
                </ScrollView>

                {/* Table Footer Pagination */}
                <View style={styles.tableFooter}>
                  <Text style={styles.footerInfo}>
                    Showing {startIndex}-{endIndex} of {filteredRows.length}{' '}
                    customers
                  </Text>

                  <View style={styles.paginationRow}>
                    <Pressable
                      disabled={safePage <= 1}
                      onPress={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      style={[
                        styles.pageBtn,
                        safePage <= 1 && styles.pageBtnDisabled,
                      ]}
                    >
                      <Ionicons
                        name="arrow-back"
                        size={13}
                        color={colors.muted}
                      />
                    </Pressable>

                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .slice(0, 4)
                      .map((pageNum) => {
                        const active = pageNum === safePage;
                        return (
                          <Pressable
                            key={pageNum}
                            onPress={() => setCurrentPage(pageNum)}
                            style={[
                              styles.pageBtn,
                              active && styles.pageBtnActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.pageBtnText,
                                active && styles.pageBtnTextActive,
                              ]}
                            >
                              {pageNum}
                            </Text>
                          </Pressable>
                        );
                      })}

                    <Pressable
                      disabled={safePage >= totalPages}
                      onPress={() =>
                        setCurrentPage((p) => Math.min(totalPages, p + 1))
                      }
                      style={[
                        styles.pageBtn,
                        safePage >= totalPages && styles.pageBtnDisabled,
                      ]}
                    >
                      <Ionicons
                        name="arrow-forward"
                        size={13}
                        color={colors.muted}
                      />
                    </Pressable>
                  </View>
                </View>
              </Card>

              {/* Right Column: Payment Summary Donut + Quick Stats */}
              <View
                style={[styles.rightColumn, isDesktop && styles.rightColumnWide]}
              >
                {/* Payment Summary Card */}
                <Card style={styles.sideCard}>
                  <View style={styles.sectionHeader}>
                    <View style={styles.sectionTitleGroup}>
                      <Ionicons name="card" size={18} color={colors.accent} />
                      <Text style={styles.sectionTitle}>Payment Summary</Text>
                    </View>
                    <Pressable
                      onPress={() => router.push('/admin/payments')}
                      hitSlop={6}
                    >
                      <Text style={styles.viewDetailsLink}>View Details →</Text>
                    </Pressable>
                  </View>

                  <View style={styles.donutSection}>
                    <PaymentDonutChart
                      total={stats.totalCollected}
                      upiTotal={stats.upiCollected}
                      cashTotal={stats.cashCollected}
                    />

                    <View style={styles.legendCol}>
                      <View style={styles.legendRow}>
                        <View style={styles.legendLeft}>
                          <View
                            style={[
                              styles.legendDot,
                              { backgroundColor: '#5BE019' },
                            ]}
                          />
                          <Text style={styles.legendLabel}>UPI</Text>
                        </View>
                        <Text style={styles.legendPct}>{stats.upiPct}%</Text>
                        <Text style={styles.legendAmt}>
                          ₹{stats.upiCollected.toLocaleString('en-IN')}
                        </Text>
                      </View>

                      <View style={styles.legendRow}>
                        <View style={styles.legendLeft}>
                          <View
                            style={[
                              styles.legendDot,
                              { backgroundColor: colors.warning },
                            ]}
                          />
                          <Text style={styles.legendLabel}>Cash</Text>
                        </View>
                        <Text style={styles.legendPct}>{stats.cashPct}%</Text>
                        <Text style={styles.legendAmt}>
                          ₹{stats.cashCollected.toLocaleString('en-IN')}
                        </Text>
                      </View>
                    </View>
                  </View>
                </Card>

                {/* Quick Stats Card */}
                <Card style={styles.sideCard}>
                  <View style={styles.sectionHeader}>
                    <View style={styles.sectionTitleGroup}>
                      <Ionicons
                        name="stats-chart"
                        size={17}
                        color={colors.accent}
                      />
                      <Text style={styles.sectionTitle}>Quick Stats</Text>
                    </View>
                  </View>

                  <View style={styles.quickStatsRow}>
                    <View style={styles.quickStatItem}>
                      <View
                        style={[
                          styles.quickStatCircle,
                          { backgroundColor: 'rgba(74, 222, 128, 0.16)' },
                        ]}
                      >
                        <Ionicons name="people" size={16} color="#4ADE80" />
                      </View>
                      <Text style={styles.quickStatVal}>{stats.total}</Text>
                      <Text style={styles.quickStatLabel}>Total</Text>
                    </View>

                    <View style={styles.quickStatItem}>
                      <View
                        style={[
                          styles.quickStatCircle,
                          { backgroundColor: colors.accentMuted },
                        ]}
                      >
                        <Ionicons
                          name="checkmark-circle"
                          size={16}
                          color={colors.accent}
                        />
                      </View>
                      <Text style={styles.quickStatVal}>
                        {stats.paidCount}
                      </Text>
                      <Text style={styles.quickStatLabel}>Paid</Text>
                    </View>

                    <View style={styles.quickStatItem}>
                      <View
                        style={[
                          styles.quickStatCircle,
                          { backgroundColor: colors.dangerMuted },
                        ]}
                      >
                        <Ionicons
                          name="alert-circle"
                          size={16}
                          color={colors.danger}
                        />
                      </View>
                      <Text style={styles.quickStatVal}>
                        {stats.unpaidCount}
                      </Text>
                      <Text style={styles.quickStatLabel}>Unpaid</Text>
                    </View>
                  </View>
                </Card>
              </View>
            </View>

            {/* Bottom 2-Column Row: Recent Activity + Upcoming Reminders */}
            <View
              style={[
                styles.bottomGrid,
                !isDesktop && styles.mainGridStacked,
              ]}
            >
              {/* Recent Activity */}
              <Card style={[styles.bottomCard, isDesktop && styles.flexHalf]}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleGroup}>
                    <Ionicons name="flash" size={17} color={colors.accent} />
                    <Text style={styles.sectionTitle}>Recent Activity</Text>
                  </View>
                  <Pressable
                    onPress={() => router.push('/admin/payments')}
                    hitSlop={6}
                  >
                    <Text style={styles.viewDetailsLink}>View All →</Text>
                  </Pressable>
                </View>

                {recentActivity.length === 0 ? (
                  <Text style={styles.emptyListHint}>
                    No recent activity yet. Added customers and payments will
                    appear here.
                  </Text>
                ) : (
                  <View style={styles.activityList}>
                    {recentActivity.map((act) => (
                      <View key={act.id} style={styles.activityRow}>
                        <View
                          style={[
                            styles.activityIcon,
                            act.type === 'payment'
                              ? { backgroundColor: 'rgba(74, 222, 128, 0.16)' }
                              : { backgroundColor: 'rgba(56, 189, 248, 0.16)' },
                          ]}
                        >
                          <Ionicons
                            name={
                              act.type === 'payment'
                                ? 'checkmark-circle'
                                : 'information-circle'
                            }
                            size={15}
                            color={
                              act.type === 'payment' ? '#4ADE80' : '#38BDF8'
                            }
                          />
                        </View>
                        <Text style={styles.activityText} numberOfLines={1}>
                          {act.text}
                        </Text>
                        <Text style={styles.activityTime}>{act.dateLabel}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </Card>

              {/* Upcoming Reminders */}
              <Card style={[styles.bottomCard, isDesktop && styles.flexHalf]}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleGroup}>
                    <Ionicons
                      name="notifications"
                      size={17}
                      color={colors.warning}
                    />
                    <Text style={styles.sectionTitle}>Upcoming Reminders</Text>
                  </View>
                  <Pressable
                    onPress={() => router.push('/admin/reminders')}
                    hitSlop={6}
                  >
                    <Text style={styles.viewDetailsLink}>View All →</Text>
                  </Pressable>
                </View>

                {upcomingReminders.length === 0 ? (
                  <Text style={styles.emptyListHint}>
                    No upcoming reminders. Expiring plans and pending dues will
                    appear here.
                  </Text>
                ) : (
                  <View style={styles.activityList}>
                    {upcomingReminders.map((rem) => (
                      <Pressable
                        key={rem.id}
                        style={styles.activityRow}
                        onPress={() =>
                          router.push({
                            pathname: '/admin/member/[id]',
                            params: { id: rem.id },
                          })
                        }
                      >
                        <Ionicons
                          name="calendar-outline"
                          size={15}
                          color={colors.muted}
                        />
                        <Text style={styles.activityText} numberOfLines={1}>
                          {rem.label}
                        </Text>
                        <View
                          style={[
                            styles.dateBadge,
                            rem.urgent && styles.dateBadgeUrgent,
                          ]}
                        >
                          <Text
                            style={[
                              styles.dateBadgeText,
                              rem.urgent && styles.dateBadgeUrgentText,
                            ]}
                          >
                            {rem.dateLabel}
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                )}
              </Card>
            </View>
          </ScrollView>
        </View>
      </View>

      {/* Quick Collect Payment Modal */}
      <Modal
        visible={Boolean(payMember)}
        transparent
        animationType="fade"
        onRequestClose={closeQuickPayModal}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Card variant="elevated" style={styles.modalCard}>
            <Text style={typography.heading}>Collect Payment</Text>
            {payMember ? (
              <>
                <Text style={styles.modalSub}>
                  {payMember.name} · {payMember.plan}
                </Text>

                <View style={styles.dueSummaryBox}>
                  <View style={styles.dueSummaryRow}>
                    <Text style={styles.dueSummaryLabel}>Plan Total</Text>
                    <Text style={styles.dueSummaryVal}>
                      ₹{payMember.totalFee.toLocaleString('en-IN')}
                    </Text>
                  </View>
                  <View style={styles.dueSummaryRow}>
                    <Text style={styles.dueSummaryLabel}>Paid So Far</Text>
                    <Text style={styles.dueSummaryVal}>
                      ₹{payMember.amountPaid.toLocaleString('en-IN')}
                    </Text>
                  </View>
                  {activeBreakdown.upiPaid > 0 ||
                  activeBreakdown.cashPaid > 0 ? (
                    <View style={styles.dueSummaryRow}>
                      <Text style={styles.dueSummaryLabel}>
                        UPI / Cash Split
                      </Text>
                      <Text style={styles.dueSplitVal}>
                        UPI ₹{activeBreakdown.upiPaid.toLocaleString('en-IN')} ·
                        Cash ₹{activeBreakdown.cashPaid.toLocaleString('en-IN')}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.dueSummaryRow}>
                    <Text style={styles.dueSummaryLabel}>Current Due</Text>
                    <Text
                      style={[
                        styles.dueSummaryVal,
                        { color: colors.warning },
                      ]}
                    >
                      ₹{activeDue.toLocaleString('en-IN')}
                    </Text>
                  </View>
                </View>

                <View style={styles.presetRow}>
                  <Pressable
                    onPress={() => {
                      setPayAmountText(String(activeDue));
                      setPayError(undefined);
                    }}
                    style={[
                      styles.presetChip,
                      enteredPay === activeDue && styles.presetChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        enteredPay === activeDue && styles.presetTextActive,
                      ]}
                    >
                      Pay Full Due (₹{activeDue.toLocaleString('en-IN')})
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setPayAmountText('');
                      setPayError(undefined);
                    }}
                    style={[
                      styles.presetChip,
                      enteredPay !== activeDue && styles.presetChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        enteredPay !== activeDue && styles.presetTextActive,
                      ]}
                    >
                      Manual Amount
                    </Text>
                  </Pressable>
                </View>

                <Input
                  label="Amount Paying Now (₹)"
                  placeholder="Enter amount"
                  value={payAmountText}
                  onChangeText={(text) => {
                    setPayAmountText(sanitizeNumericInput(text));
                    if (payError) setPayError(undefined);
                  }}
                  keyboardType="numeric"
                  error={payError}
                />

                <PaymentModeSelector
                  value={payMode}
                  onChange={setPayMode}
                  label="Paid Via (UPI Online / Cash)"
                />

                <View style={styles.remainingRow}>
                  <Text style={styles.dueSummaryLabel}>
                    Remaining After Payment
                  </Text>
                  <Text
                    style={[
                      styles.dueSummaryVal,
                      {
                        color:
                          remainingAfterPay === 0
                            ? colors.accent
                            : colors.warning,
                      },
                    ]}
                  >
                    ₹{remainingAfterPay.toLocaleString('en-IN')}
                  </Text>
                </View>

                <View style={styles.modalActions}>
                  <Button
                    title="Cancel"
                    variant="secondary"
                    disabled={paySaving}
                    onPress={closeQuickPayModal}
                    style={styles.modalBtn}
                  />
                  <Button
                    title="Save Payment"
                    onPress={handleConfirmQuickPay}
                    loading={paySaving}
                    style={styles.modalBtn}
                  />
                </View>
              </>
            ) : null}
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
  shell: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
  },
  mainColumn: {
    flex: 1,
    backgroundColor: colors.background,
  },
  pressed: {
    opacity: 0.8,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: '#13161B',
  },
  mobileBrandLogo: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
  },
  topSearchWrap: {
    flex: 1,
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 40,
  },
  topSearchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
  },
  topRightIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  topIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.danger,
  },
  topAvatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: colors.accent,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topAvatarInner: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topAvatarText: {
    color: colors.accentText,
    fontSize: 13,
    fontWeight: '800',
  },
  workspaceScroll: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  mobileNavStrip: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  mobileNavPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mobileNavActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  mobileNavText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  mobileNavTextActive: {
    color: colors.accentText,
    fontSize: 12,
    fontWeight: '700',
  },
  heroBanner: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#121417',
    position: 'relative',
  },
  heroRightImage: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '55%',
    height: '100%',
  },
  heroOverlay: {
    backgroundColor: 'rgba(18, 20, 23, 0.25)',
    padding: spacing.lg,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  heroLeft: {
    flex: 1,
    minWidth: 220,
    gap: 4,
  },
  heroTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroTitle: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '500',
  },
  timeframeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  timeframeText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  kpiGridMobile: {
    flexWrap: 'wrap',
  },
  kpiCard: {
    flex: 1,
    minWidth: 160,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md + 2,
  },
  kpiCardHalf: {
    flex: undefined,
    width: '48%',
    minWidth: undefined,
  },
  kpiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  kpiIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiGreenBg: {
    backgroundColor: 'rgba(74, 222, 128, 0.14)',
  },
  kpiLimeBg: {
    backgroundColor: colors.accentMuted,
  },
  kpiAmberBg: {
    backgroundColor: colors.warningMuted,
  },
  kpiPurpleBg: {
    backgroundColor: 'rgba(129, 140, 248, 0.16)',
  },
  kpiTextCol: {
    flex: 1,
  },
  kpiValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  kpiLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  mainGrid: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignItems: 'flex-start',
  },
  mainGridStacked: {
    flexDirection: 'column',
  },
  customersCard: {
    gap: spacing.md,
    width: '100%',
  },
  customersWide: {
    flex: 1.85,
  },
  rightColumn: {
    gap: spacing.lg,
    width: '100%',
  },
  rightColumnWide: {
    flex: 1,
    minWidth: 290,
  },
  sideCard: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  addCustomerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  addCustomerText: {
    color: colors.accentText,
    fontSize: 13,
    fontWeight: '800',
  },
  innerSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 40,
  },
  innerSearchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
  },
  filterChipsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  filterChipText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  filterChipTextActive: {
    color: colors.accentText,
  },
  tableScrollContainer: {
    flexGrow: 1,
  },
  tableWrap: {
    minWidth: 680,
    flex: 1,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  th: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md - 2,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(42, 48, 58, 0.55)',
  },
  td: {
    color: colors.text,
    fontSize: 13,
  },
  colIdx: {
    width: 30,
    color: colors.muted,
  },
  colName: {
    flex: 1.3,
    paddingRight: spacing.sm,
  },
  nameLink: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  colPhone: {
    flex: 1.25,
    paddingRight: spacing.sm,
  },
  colPlan: {
    flex: 1.1,
    paddingRight: spacing.sm,
  },
  colAmount: {
    width: 90,
  },
  amountText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dueSubText: {
    color: colors.warning,
    fontSize: 10,
    fontWeight: '600',
  },
  colStatus: {
    width: 78,
    alignItems: 'flex-start',
  },
  statusPill: {
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: radius.full,
  },
  statusPaid: {
    backgroundColor: 'rgba(74, 222, 128, 0.18)',
  },
  statusUnpaid: {
    backgroundColor: colors.dangerMuted,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusPaidText: {
    color: '#4ADE80',
  },
  statusUnpaidText: {
    color: colors.danger,
  },
  colMode: {
    width: 102,
    alignItems: 'flex-start',
  },
  modePill: {
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modePillText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '600',
  },
  colAction: {
    width: 94,
  },
  actionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  actionIconBtn: {
    padding: 3,
  },
  emptyTableBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    gap: 6,
  },
  emptyTableTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  emptyTableSub: {
    color: colors.muted,
    fontSize: 12,
    textAlign: 'center',
  },
  tableFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  footerInfo: {
    color: colors.muted,
    fontSize: 12,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pageBtn: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageBtnActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  pageBtnDisabled: {
    opacity: 0.4,
  },
  pageBtnText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  pageBtnTextActive: {
    color: colors.accentText,
  },
  viewDetailsLink: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  donutSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.xs,
  },
  legendCol: {
    flex: 1,
    gap: spacing.md,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  legendLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  legendPct: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  legendAmt: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  quickStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: spacing.xs,
  },
  quickStatItem: {
    alignItems: 'center',
    gap: 4,
  },
  quickStatCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  quickStatVal: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  quickStatLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  bottomGrid: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  bottomCard: {
    gap: spacing.md,
    width: '100%',
  },
  flexHalf: {
    flex: 1,
  },
  emptyListHint: {
    color: colors.muted,
    fontSize: 13,
    paddingVertical: spacing.sm,
  },
  activityList: {
    gap: spacing.sm + 2,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingVertical: 4,
  },
  activityIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityText: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
  },
  activityTime: {
    color: colors.muted,
    fontSize: 11,
  },
  dateBadge: {
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dateBadgeUrgent: {
    backgroundColor: colors.dangerMuted,
    borderColor: 'rgba(255, 90, 95, 0.4)',
  },
  dateBadgeText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  dateBadgeUrgentText: {
    color: colors.danger,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.76)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    gap: spacing.md,
  },
  modalSub: {
    ...typography.caption,
  },
  dueSummaryBox: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  dueSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dueSummaryLabel: {
    ...typography.caption,
    color: colors.muted,
  },
  dueSummaryVal: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  dueSplitVal: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  presetRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  presetChip: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  presetChipActive: {
    backgroundColor: colors.accentMuted,
    borderColor: colors.accent,
  },
  presetText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  presetTextActive: {
    color: colors.accent,
  },
  remainingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  modalBtn: {
    flex: 1,
  },
});
