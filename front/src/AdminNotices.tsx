import React, { useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { ApiError } from './api';
import { createComunicado, parseLocal, updateComunicado, type AdminLine } from './adminApi';
import { usePulse, useUndoToast } from './confirm';
import { useFadeSlideEntrance, useListEntrance } from './motion';
import { useLanguage } from './i18n';
import './i18n/admin';
import { useTheme } from './theme';
import type { Comunicado } from './types';
import { Button, Empty, Field, Notice, Segmented, SkeletonRows, useStyles } from './ui';
import { useResource } from './useResource';

type Audience = Comunicado['audiencia'];
const audiences: Audience[] = ['todos', 'pasajeros', 'conductores'];

function NoticeForm({ onCreated, onCancel }: { onCreated: (title: string) => void; onCancel: () => void }) {
  const { t } = useLanguage();
  const styles = useStyles();
  const lines = useResource<{ lineas: AdminLine[] }>('/admin/lineas');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState<Audience>('todos');
  const [lineId, setLineId] = useState(0);
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const entrance = useFadeSlideEntrance('notice-form', 8);

  async function submit() {
    if (lock.current) return;
    const next: Record<string, string> = {};
    const name = title.trim();
    const text = message.trim();
    if (name.length < 3 || name.length > 80) next.titulo = t('admin.notices.titleRule');
    if (text.length < 10 || text.length > 500) next.mensaje = t('admin.notices.messageRule');
    let fin: Date | null = null;
    if (endDate.trim()) {
      fin = parseLocal(endDate, endTime.trim() || '23:59');
      if (!fin) next.fin = t('admin.notices.endInvalid');
      else if (fin.getTime() <= Date.now()) next.fin = t('admin.notices.endPast');
    }
    setFields(next);
    setError('');
    if (Object.keys(next).length) return;
    lock.current = true;
    setBusy(true);
    try {
      await createComunicado({
        titulo: name, mensaje: text, audiencia: audience,
        ...(lineId ? { linea_id: lineId } : {}), ...(fin ? { fin: fin.toISOString() } : {}),
      });
      onCreated(name);
    } catch (reason) {
      if (reason instanceof ApiError) setFields(reason.fields);
      setError((reason as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <Animated.View style={[styles.panel, entrance]}>
      <Field label={t('admin.notices.titleField')} value={title} onChangeText={setTitle} error={fields.titulo} editable={!busy} maxLength={80} />
      <Field label={t('admin.notices.messageField')} value={message} onChangeText={setMessage} error={fields.mensaje} editable={!busy}
        multiline maxLength={500} style={{ minHeight: 96, textAlignVertical: 'top' }} />
      <Text style={styles.small}>{t('admin.notices.messageCount', { count: message.length })}</Text>
      <Segmented label={t('admin.notices.audience')} value={audience} disabled={busy} onChange={setAudience}
        options={audiences.map((value) => ({ value, label: t(`admin.notices.audience.${value}`) }))} />
      {lines.data && (
        <Segmented<number> label={t('admin.notices.line')} value={lineId} disabled={busy} onChange={setLineId} compact
          options={[{ value: 0, label: t('admin.notices.allLines') }, ...lines.data.lineas.map((line) => ({ value: line.id, label: line.codigo }))]} />
      )}
      <Field label={t('admin.notices.endDate')} placeholder="AAAA-MM-DD" value={endDate} onChangeText={setEndDate} error={fields.fin}
        editable={!busy} autoCapitalize="none" keyboardType="numbers-and-punctuation" />
      <Field label={t('admin.notices.endTime')} placeholder="HH:MM" value={endTime} onChangeText={setEndTime}
        editable={!busy} autoCapitalize="none" keyboardType="numbers-and-punctuation" />
      {!!error && <Notice message={error} />}
      <View style={styles.row}>
        <Button title={t('admin.notices.publish')} busy={busy} onPress={() => void submit()} style={styles.grow} />
        <Button secondary title={t('common.cancel')} disabled={busy} onPress={onCancel} />
      </View>
    </Animated.View>
  );
}

function NoticeRow({ item, onChanged }: { item: Comunicado; onChanged: () => Promise<unknown> }) {
  const { t, language } = useLanguage();
  const theme = useTheme();
  const styles = useStyles();
  const { showUndo } = useUndoToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const locale = language === 'es' ? 'es-CL' : 'en-GB';
  const date = (iso: string) => new Date(iso).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' });

  async function deactivate() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await updateComunicado(item.id, { activo: false });
      await onChanged();
      showUndo({
        message: t('admin.notices.deactivatedUndo', { title: item.titulo }),
        onUndo: async () => {
          await updateComunicado(item.id, { activo: true });
          await onChanged();
        },
      });
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <View testID={`admin-notice-${item.id}`} style={[styles.panel, { borderWidth: 1, borderColor: theme.edge, gap: 6 }]}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <Text style={[styles.label, styles.grow]}>{item.titulo}</Text>
        <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: item.activo ? theme.activeSurface : theme.inactiveSurface }}>
          <Text style={{ fontFamily: theme.fonts.semibold, fontSize: 13, color: item.activo ? theme.activeInk : theme.error }}>
            {item.activo ? t('admin.statusActive') : t('admin.statusInactive')}
          </Text>
        </View>
      </View>
      <Text style={styles.body}>{item.mensaje}</Text>
      <Text style={styles.small}>
        {t('admin.notices.meta', { audience: t(`admin.notices.audience.${item.audiencia}`), line: item.linea ? item.linea.codigo : t('admin.notices.allLines') })}
      </Text>
      <Text style={styles.small}>
        {item.fin ? t('admin.notices.validRange', { from: date(item.inicio), to: date(item.fin) }) : t('admin.notices.validFrom', { from: date(item.inicio) })}
      </Text>
      {!!error && <Notice message={error} />}
      {item.activo && (
        <Button secondary title={t('admin.deactivate')} accessibilityLabel={t('admin.notices.deactivateLabel', { title: item.titulo })}
          busy={busy} onPress={() => void deactivate()} />
      )}
    </View>
  );
}

export function AdminNotices() {
  const { t } = useLanguage();
  const styles = useStyles();
  const notices = useResource<{ comunicados: Comunicado[] }>('/admin/comunicados');
  const [showForm, setShowForm] = useState(false);
  const [banner, setBanner] = useState('');
  const list = notices.data?.comunicados ?? [];
  const entrance = useListEntrance('admin-notices', list.length);
  const pulse = usePulse(banner);

  return (
    <View style={{ gap: 16 }}>
      <Text accessibilityRole="header" style={styles.title}>{t('admin.notices.title')}</Text>
      <Text style={styles.subtitle}>{t('admin.notices.intro')}</Text>
      {!showForm && <Button title={t('admin.notices.new')} onPress={() => { setShowForm(true); setBanner(''); }} />}
      {showForm && (
        <NoticeForm onCancel={() => setShowForm(false)}
          onCreated={(title) => { setShowForm(false); setBanner(t('admin.notices.created', { title })); void notices.reload(true); }} />
      )}
      {!!banner && <Animated.View style={pulse}><Notice kind="success" message={banner} /></Animated.View>}
      {notices.loading && !notices.data && !notices.error && <SkeletonRows count={3} />}
      {!!notices.error && <Notice message={notices.error} stale={!!notices.data} retry={notices.reload} />}
      {notices.data && list.length === 0 && <Empty title={t('admin.notices.empty')} text={t('admin.notices.emptyHelp')} />}
      {list.map((item, index) => (
        <Animated.View key={item.id} style={entrance(index)}><NoticeRow item={item} onChanged={() => notices.reload(true)} /></Animated.View>
      ))}
    </View>
  );
}
