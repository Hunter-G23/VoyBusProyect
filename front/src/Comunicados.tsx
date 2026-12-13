import React, { useEffect, useState } from 'react';
import { Animated, Platform, Text, View } from 'react-native';
import { storage } from './storage';
import { notify } from './notify';
import { useResource } from './useResource';
import type { Comunicado } from './types';
import { Icon } from './ui';
import { focusRing, ScalePressable, useFadeSlideEntrance, type PressState } from './motion';
import { useTheme } from './theme';
import { useLanguage } from './i18n';
import './i18n/comunicados';

const seenKey = 'voybus-comunicados-vistos';
const dismissedIds = new Set<number>(); // descartados durante la sesión, también al cambiar de pestaña
const announced = new Set<number>(); // evita avisar dos veces en la misma sesión mientras se lee el almacenamiento

/** Notificación local una sola vez por comunicado nuevo (ids vistos en storage). */
function useAnnounce(items: Comunicado[], title: string) {
  const ids = items.map(item => item.id).join(',');
  useEffect(() => {
    const fresh = items.filter(item => !announced.has(item.id));
    // En web el banner ya es el aviso; la notificación en pantalla duplicaba el mensaje y desplazaba el mapa.
    if (!fresh.length || Platform.OS === 'web') return;
    fresh.forEach(item => announced.add(item.id));
    void (async () => {
      try {
        const raw: unknown = JSON.parse((await storage.get(seenKey)) ?? '[]');
        const seen = Array.isArray(raw) ? raw as number[] : [];
        const news = fresh.filter(item => !seen.includes(item.id));
        if (!news.length) return;
        await storage.set(seenKey, JSON.stringify([...seen, ...news.map(item => item.id)].slice(-100)));
        for (const item of news) await notify(title, item.titulo);
      } catch { /* los avisos son opcionales: el banner ya muestra el comunicado */ }
    })();
  }, [ids]);
}

function Banner({ item, onDismiss }: { item: Comunicado; onDismiss: () => void }) {
  const theme = useTheme(); const { t } = useLanguage();
  const entrance = useFadeSlideEntrance(`comunicado-${item.id}`, -6);
  return <Animated.View testID={`comunicado-${item.id}`} style={[{
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 12, borderRadius: 12,
    backgroundColor: theme.temporarySurface, borderWidth: 1, borderColor: theme.edge,
  }, entrance]}>
    <Icon name="megaphone-outline" color={theme.temporaryInk} />
    <View style={{ flex: 1, minWidth: 0, paddingVertical: 8 }}>
      <Text style={{ color: theme.temporaryInk, fontFamily: theme.fonts.semibold, fontSize: 15 }}>{item.titulo}</Text>
      <Text style={{ color: theme.temporaryInk, fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 19 }}>{item.mensaje}</Text>
    </View>
    <ScalePressable accessibilityRole="button" accessibilityLabel={t('comunicados.dismiss', { title: item.titulo })} onPress={onDismiss}
      style={({ focused }: PressState) => [{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }, focusRing(focused, theme.action)]}>
      <Icon name="close" size={20} color={theme.temporaryInk} />
    </ScalePressable>
  </Animated.View>;
}

/** Banners compactos y descartables. `max` limita cuántos se ven a la vez. */
export function Comunicados({ items, max = 3 }: { items?: Comunicado[]; max?: number }) {
  const { t } = useLanguage(); const theme = useTheme();
  const [, rerender] = useState(0);
  useAnnounce(items ?? [], t('comunicados.notifyTitle'));
  const open = (items ?? []).filter(item => !dismissedIds.has(item.id));
  if (!open.length) return null;
  return <View accessibilityLabel={t('comunicados.region')} style={{ gap: 8 }}>
    {open.slice(0, max).map(item => <Banner key={item.id} item={item} onDismiss={() => { dismissedIds.add(item.id); rerender(n => n + 1); }} />)}
    {open.length > max && <Text style={{ color: theme.muted, fontFamily: theme.fonts.body, fontSize: 14 }}>{t('comunicados.more', { count: open.length - max })}</Text>}
  </View>;
}

/** Comunicados vigentes para pasajeros (sesión opcional). Sin error visible: si falla, simplemente no hay banner. */
export function PassengerComunicados({ lineId, max }: { lineId?: number; max?: number }) {
  const list = useResource<{ comunicados: Comunicado[] }>(`/comunicados${lineId ? `?linea_id=${lineId}` : ''}`, true);
  return <Comunicados items={list.data?.comunicados} max={max} />;
}
