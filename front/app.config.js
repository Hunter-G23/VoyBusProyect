const googlePlugin = '@react-native-google-signin/google-signin';

module.exports = ({ config }) => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  const iosUrlScheme = iosClientId?.split('.').reverse().join('.');

  return {
    ...config,
    ios: { ...config.ios, bundleIdentifier: 'cl.ucn.voybus' },
    plugins: config.plugins.map(plugin =>
      plugin === googlePlugin && iosUrlScheme ? [googlePlugin, { iosUrlScheme }] : plugin,
    ),
  };
};
