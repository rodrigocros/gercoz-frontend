'use client';

import { useParams } from 'next/navigation';
import DraftEditor from './components/draft-editor';

export default function RevisionEditorPage() {
  const { id, revisionId } = useParams<{ id: string; revisionId: string }>();

  return <DraftEditor sheetId={id} revisionId={revisionId} />;
}
