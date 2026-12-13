import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Keyboard, Platform, Text, View } from 'react-native';
import { AdminLinesView } from './AdminLines';
import { AdminMonitor } from './AdminMonitor';
import { AdminNetwork } from './AdminNetwork';
import { AdminNotices } from './AdminNotices';
import { AdminReports } from './AdminReports';
import { AdminShifts } from './AdminShifts';
import { AdminUsers } from './AdminUsers';
import { AdminVehicles } from './AdminVehicles';
import { useLanguage } from './i18n';
import './i18n/admin';
import { motion, useNativeDriver, useReducedMotion } from './motion';
import { Back, MenuRow, useStyles, type IconName } from './ui';

export type AdminSection = 'monitor' | 'shifts' | 'notices' | 'lines' | 'users' | 'vehicles' | 'network' | 'reports';

export type AdminHomeProps = {
  onBack: () => void;
  initialSection?: AdminSection | null;
};

const headingFocusProps = Platform.OS === 'web' ? { tabIndex: -1 } : {};

function focusHeading(heading: React.ComponentRef<typeof Text> | null) {
  if (!heading) return;
  if (Platform.OS === 'web') heading.focus();
  else AccessibilityInfo.sendAccessibilityEvent(heading, 'focus');
}

const menuItems: readonly { key: AdminSection; icon: IconName }[] = [
  { key: 'monitor', icon: 'speedometer-outline' },
  { key: 'shifts', icon: 'calendar-outline' },
  { key: 'notices', icon: 'megaphone-outline' },
  { key: 'lines', icon: 'pulse-outline' },
  { key: 'users', icon: 'people-outline' },
  { key: 'vehicles', icon: 'bus-outline' },
  { key: 'network', icon: 'git-network-outline' },
  { key: 'reports', icon: 'flag-outline' },
];

export function AdminHome({ onBack, initialSection = null }: AdminHomeProps) {
  const { t } = useLanguage();
  const styles = useStyles();
  const reduced = useReducedMotion();
  const [section, setSection] = useState<AdminSection | null>(initialSection);
  const previousSection = useRef(section);
  const progress = useRef(new Animated.Value(1)).current;
  const heading = useRef<React.ComponentRef<typeof Text>>(null);

  useLayoutEffect(() => {
    if (previousSection.current === section) return;
    previousSection.current = section;
    focusHeading(heading.current);
    if (reduced) return;
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: motion.screen,
      easing: motion.easing,
      useNativeDriver,
    });
    animation.start();
    return () => {
      animation.stop();
      progress.setValue(1);
    };
  }, [section, reduced, progress]);

  const select = useCallback((value: AdminSection | null) => {
    if (Platform.OS !== 'web') Keyboard.dismiss();
    setSection(value);
  }, []);

  const back = useCallback(() => {
    if (section) select(null);
    else onBack();
  }, [section, select, onBack]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => subscription.remove();
  }, [back]);

  if (section === 'reports') {
    return <AdminReports onBack={() => select(null)} />;
  }

  if (section === 'lines') {
    return <AdminLinesView onBack={() => select(null)} onReports={() => select('reports')} />;
  }

  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <Animated.View
        style={[
          styles.page,
          { flex: 1 },
          !reduced && {
            opacity: progress,
            transform: [
              {
                translateX: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [section ? 24 : -24, 0],
                }),
              },
            ],
          },
        ]}
      >
        <Back onPress={back} />
        {!section && (
          <>
            <Text
              ref={heading}
              accessible
              accessibilityRole="header"
              {...headingFocusProps}
              style={styles.title}
            >
              {t('admin.menuTitle')}
            </Text>
            <Text style={styles.subtitle}>{t('admin.menuIntro')}</Text>
            <View style={{ gap: 8 }}>
              {menuItems.map((item) => (
                <MenuRow
                  key={item.key}
                  icon={item.icon}
                  title={t(`admin.menu.${item.key}`)}
                  onPress={() => select(item.key)}
                />
              ))}
            </View>
          </>
        )}
        {section === 'monitor' && <AdminMonitor />}
        {section === 'shifts' && <AdminShifts />}
        {section === 'notices' && <AdminNotices />}
        {section === 'users' && <AdminUsers />}
        {section === 'vehicles' && <AdminVehicles />}
        {section === 'network' && <AdminNetwork />}
      </Animated.View>
    </View>
  );
}
