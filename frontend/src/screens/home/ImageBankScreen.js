import StudyFileLibraryScreen from './StudyFileLibraryScreen';

export default function ImageBankScreen(props) {
  return (
    <StudyFileLibraryScreen
      {...props}
      areaType="image_bank"
      title="Image Bank"
      subtitle="Study images by subject"
    />
  );
}
