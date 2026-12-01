import StudyFileLibraryScreen from './StudyFileLibraryScreen';

export default function PdfScreen(props) {
  return (
    <StudyFileLibraryScreen
      {...props}
      areaType="pdf"
      title="File Library"
      subtitle="Study notes by subject"
    />
  );
}
