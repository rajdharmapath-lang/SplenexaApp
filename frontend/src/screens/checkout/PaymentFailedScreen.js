import PaymentOutcomeScreen from './PaymentOutcomeScreen';

export default function PaymentFailedScreen({ message, onRetry, onBack }) {
  return (
    <PaymentOutcomeScreen
      success={false}
      message={message}
      onPrimaryAction={onRetry}
      onSecondaryAction={onBack}
    />
  );
}
