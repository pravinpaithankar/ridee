import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { COLORS, SPACING, RADIUS } from '../../src/constants/theme';

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async () => {
    if (!username || !email || !password) { setError('Fill in all required fields'); return; }
    setLoading(true);
    setError('');
    try {
      await register(username, email, password, fullName);
      router.replace('/(tabs)');
    } catch (e: any) {
      setError(e.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.logoWrap}>
            <MaterialCommunityIcons name="motorbike" size={48} color={COLORS.primary} />
            <Text style={styles.logo}>JOIN RIDEE</Text>
            <Text style={styles.subtitle}>Create your rider profile</Text>
          </View>

          <View style={styles.form}>
            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.inputWrap}>
              <MaterialCommunityIcons name="account-outline" size={20} color={COLORS.textTertiary} style={styles.inputIcon} />
              <TextInput testID="register-username-input" style={styles.input} placeholder="Username" placeholderTextColor={COLORS.textTertiary} value={username} onChangeText={setUsername} autoCapitalize="none" />
            </View>

            <View style={styles.inputWrap}>
              <MaterialCommunityIcons name="card-account-details-outline" size={20} color={COLORS.textTertiary} style={styles.inputIcon} />
              <TextInput testID="register-fullname-input" style={styles.input} placeholder="Full Name (optional)" placeholderTextColor={COLORS.textTertiary} value={fullName} onChangeText={setFullName} />
            </View>

            <View style={styles.inputWrap}>
              <MaterialCommunityIcons name="email-outline" size={20} color={COLORS.textTertiary} style={styles.inputIcon} />
              <TextInput testID="register-email-input" style={styles.input} placeholder="Email" placeholderTextColor={COLORS.textTertiary} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
            </View>

            <View style={styles.inputWrap}>
              <MaterialCommunityIcons name="lock-outline" size={20} color={COLORS.textTertiary} style={styles.inputIcon} />
              <TextInput testID="register-password-input" style={styles.input} placeholder="Password" placeholderTextColor={COLORS.textTertiary} value={password} onChangeText={setPassword} secureTextEntry />
            </View>

            <TouchableOpacity testID="register-submit-btn" style={styles.primaryBtn} onPress={handleRegister} disabled={loading} activeOpacity={0.7}>
              {loading ? <ActivityIndicator color={COLORS.primaryText} /> : <Text style={styles.primaryBtnText}>CREATE ACCOUNT</Text>}
            </TouchableOpacity>

            <TouchableOpacity testID="go-to-login-btn" onPress={() => router.back()} activeOpacity={0.7} style={styles.linkBtn}>
              <Text style={styles.linkText}>Already have an account? <Text style={styles.linkAccent}>Sign In</Text></Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: SPACING.l },
  logoWrap: { alignItems: 'center', marginBottom: SPACING.xxl },
  logo: { fontSize: 32, fontWeight: '900', color: COLORS.primary, letterSpacing: 4, marginTop: SPACING.s },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, marginTop: SPACING.xs, letterSpacing: 1 },
  form: { gap: SPACING.m },
  error: { color: COLORS.danger, fontSize: 14, textAlign: 'center', backgroundColor: 'rgba(255,59,48,0.1)', padding: SPACING.s, borderRadius: RADIUS.m },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: RADIUS.m, borderWidth: 1, borderColor: COLORS.border, height: 56, paddingHorizontal: SPACING.m },
  inputIcon: { marginRight: SPACING.s },
  input: { flex: 1, color: COLORS.text, fontSize: 16 },
  primaryBtn: { height: 56, borderRadius: RADIUS.m, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginTop: SPACING.s },
  primaryBtnText: { color: COLORS.primaryText, fontWeight: '700', fontSize: 16, letterSpacing: 1 },
  linkBtn: { alignItems: 'center', paddingVertical: SPACING.m },
  linkText: { color: COLORS.textSecondary, fontSize: 14 },
  linkAccent: { color: COLORS.primary, fontWeight: '700' },
});
