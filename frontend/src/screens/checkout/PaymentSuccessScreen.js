import PaymentOutcomeScreen from './PaymentOutcomeScreen';

export default function PaymentSuccessScreen({ planName, durationMonths, onContinue }) {
  return (
    <PaymentOutcomeScreen
      success
      planName={planName}
      durationMonths={durationMonths}
      onPrimaryAction={onContinue}
    />
  );
}
