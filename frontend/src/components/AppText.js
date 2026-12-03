import { Text as NativeText } from 'react-native';

const noTextShadow = {
  textShadowColor: 'rgba(0, 0, 0, 0)',
  textShadowOffset: { width: 0, height: 0 },
  textShadowRadius: 0,
};

export default function AppText({ style, ...props }) {
  return <NativeText {...props} style={[style, noTextShadow]} />;
}
