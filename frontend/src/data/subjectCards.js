const SUBJECT_IMAGE_ALIASES = {
  anaesthesia: 'anesthesia',
  medicine: 'internalmedicine',
  obgyn: 'obsgyne',
  obstetricsandgynecology: 'obsgyne',
  obstetricsgynecology: 'obsgyne',
  obsandgynge: 'obsgyne',
  'obsandgynae': 'obsgyne',
  orthopaedics: 'orthopedics',
};

export function getSubjectKey(subject) {
  const key = String(subject || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return SUBJECT_IMAGE_ALIASES[key] || key;
}

export const SUBJECT_CARDS = [
  { key: 'anatomy', name: 'Anatomy', image: require('../assets/images/subjects/cards/Anatomy.png') },
  { key: 'anesthesia', name: 'Anaesthesia', image: require('../assets/images/subjects/cards/Anesthesia.png') },
  { key: 'biochemistry', name: 'Biochemistry', image: require('../assets/images/subjects/cards/Biochemistry.png') },
  { key: 'dermatology', name: 'Dermatology', image: require('../assets/images/subjects/cards/Dermatology.png') },
  { key: 'ent', name: 'ENT', image: require('../assets/images/subjects/cards/ENT.png') },
  { key: 'forensicmedicine', name: 'Forensic Medicine', image: require('../assets/images/subjects/cards/Forensic Medicine.png') },
  { key: 'internalmedicine', name: 'Medicine', image: require('../assets/images/subjects/cards/Internal Medicine.png') },
  { key: 'microbiology', name: 'Microbiology', image: require('../assets/images/subjects/cards/Microbiology.png') },
  { key: 'obsgyne', name: 'Obs and Gynge', image: require('../assets/images/subjects/cards/Obs-Gyne.png') },
  { key: 'ophthalmology', name: 'Ophthalmology', image: require('../assets/images/subjects/cards/Ophthalmology.png') },
  { key: 'orthopedics', name: 'Orthopaedics', image: require('../assets/images/subjects/cards/Orthopedics.png') },
  { key: 'pathology', name: 'Pathology', image: require('../assets/images/subjects/cards/Pathology.png') },
  { key: 'pediatrics', name: 'Pediatrics', image: require('../assets/images/subjects/cards/Pediatrics.png') },
  { key: 'pharmacology', name: 'Pharmacology', image: require('../assets/images/subjects/cards/Pharmacology.png') },
  { key: 'physiology', name: 'Physiology', image: require('../assets/images/subjects/cards/Physiology.png') },
  { key: 'psm', name: 'PSM', image: require('../assets/images/subjects/cards/PSM.png') },
  { key: 'psychiatry', name: 'Psychiatry', image: require('../assets/images/subjects/cards/Psychiatry.png') },
  { key: 'radiology', name: 'Radiology', image: require('../assets/images/subjects/cards/Radiology.png') },
  { key: 'surgery', name: 'Surgery', image: require('../assets/images/subjects/cards/Surgery.png') },
];
