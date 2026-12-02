import * as Haptics from 'expo-haptics';
import { useRef, useState, type ComponentRef, type Ref } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-context';
import { Icon } from '@/components/icon';
import { Txt } from '@/components/txt';
import { Button, Card } from '@/components/ui';
import { useTheme } from '@/theme/settings-context';
import { fonts, radius, space } from '@/theme/typography';

type Mode = 'sign-in' | 'sign-up';
type InputRef = ComponentRef<typeof TextInput>;

export function SignIn() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { signIn, signUp, resetPassword } = useAuth();

  const [mode, setMode] = useState<Mode>('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const emailRef = useRef<InputRef>(null);
  const passwordRef = useRef<InputRef>(null);

  const signingUp = mode === 'sign-up';
  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const canSubmit = emailOk && password.length >= 6 && (!signingUp || name.trim().length > 0) && !busy;

  const switchMode = (next: Mode) => {
    Haptics.selectionAsync().catch(() => {});
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (signingUp) {
        const { needsConfirmation } = await signUp(email, password, name);
        if (needsConfirmation) {
          setNotice(`We sent a confirmation link to ${email.trim()}. Open it, then come back and sign in.`);
          setMode('sign-in');
          setPassword('');
        }
      } else {
        await signIn(email, password);
      }
      // On success the root layout switches to the app by itself.
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!emailOk) {
      setError('Type your email above first, then tap “Forgot password?” again.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await resetPassword(email);
      setNotice(`If ${email.trim()} has an account, a reset link is on its way.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the reset email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
          paddingHorizontal: space.screen,
        }}
      >
        <View style={{ alignItems: 'center', marginBottom: 28 }}>
          <View style={[styles.logo, { backgroundColor: colors.accentTint }]}>
            <Icon name="curve" size={34} color={colors.accent} />
          </View>
          <Txt display size={34} accessibilityRole="header" style={{ marginTop: 14 }}>
            Serpantina
          </Txt>
          <Txt size={15} color="muted" align="center" style={{ marginTop: 4 }}>
            Record your rides. Find the best roads.
          </Txt>
        </View>

        <View accessibilityRole="tablist" style={[styles.segment, { backgroundColor: colors.surface2 }]}>
          {(['sign-in', 'sign-up'] as const).map((m) => {
            const on = mode === m;
            return (
              <Pressable
                key={m}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => switchMode(m)}
                style={[styles.segmentItem, on && { backgroundColor: colors.surface }]}
              >
                <Txt weight={on ? 600 : 500} color={on ? 'text' : 'muted'}>
                  {m === 'sign-in' ? 'Sign in' : 'Create account'}
                </Txt>
              </Pressable>
            );
          })}
        </View>

        <Card style={{ padding: 16, gap: 12, marginTop: 14 }}>
          {signingUp && (
            <Field
              label="Your name"
              value={name}
              onChangeText={setName}
              placeholder="e.g. Dimitris"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
            />
          )}
          <Field
            ref={emailRef}
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            textContentType={signingUp ? 'username' : 'emailAddress'}
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <Field
            ref={passwordRef}
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder={signingUp ? 'At least 6 characters' : 'Your password'}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={signingUp ? 'new-password' : 'current-password'}
            textContentType={signingUp ? 'newPassword' : 'password'}
            returnKeyType="go"
            onSubmitEditing={submit}
          />

          {error ? (
            <Txt size={13} color={colors.rec} accessibilityLiveRegion="polite">
              {error}
            </Txt>
          ) : null}
          {notice ? (
            <View style={[styles.notice, { backgroundColor: colors.accentTint }]}>
              <Icon name="check" size={16} color={colors.accent} />
              <Txt size={13} lineHeight={18} style={{ flex: 1 }} accessibilityLiveRegion="polite">
                {notice}
              </Txt>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', marginTop: 4 }}>
            <Button
              label={busy ? '' : signingUp ? 'Create account' : 'Sign in'}
              onPress={submit}
              disabled={!canSubmit}
              accessibilityState={{ disabled: !canSubmit, busy }}
              style={!canSubmit && { opacity: 0.5 }}
            />
            {busy ? (
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={styles.spinner}>
                  <ActivityIndicator color={colors.onAccent} />
                </View>
              </View>
            ) : null}
          </View>

          {!signingUp && (
            <Pressable accessibilityRole="button" onPress={forgot} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 6 }}>
              <Txt size={13} weight={600} color="accent">
                Forgot password?
              </Txt>
            </Pressable>
          )}
        </Card>

        <Txt size={12} color="muted" align="center" lineHeight={17} style={{ marginTop: 16 }}>
          Your rides stay on your phone too, so recording works without signal.
        </Txt>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type FieldProps = TextInputProps & { label: string; ref?: Ref<InputRef> };

function Field({ label, ref, style, ...input }: FieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt size={13} weight={600}>
        {label}
      </Txt>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.bg,
            borderColor: focused ? colors.accent : colors.border,
            fontFamily: fonts.body[400],
          },
          style,
        ]}
        {...input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { width: 72, height: 72, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: radius.lg, gap: 4 },
  segmentItem: { flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  input: { height: 50, borderRadius: radius.md, borderWidth: 1.5, paddingHorizontal: 14, fontSize: 16 },
  notice: { flexDirection: 'row', gap: 8, padding: 10, borderRadius: radius.md, alignItems: 'flex-start' },
  spinner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
