import api from '@/lib/api';

const DOCUMENT_PROCESSING_TIMEOUT = 120000;

export async function listDocuments(teamId, signal) {
  const { data } = await api.get('/files', {
    params: { teamId },
    signal,
  });
  return data;
}

export async function uploadDocument(teamId, file) {
  const formData = new FormData();
  formData.append('document', file);

  const { data } = await api.post('/files/upload', formData, {
    params: { teamId },
    timeout: DOCUMENT_PROCESSING_TIMEOUT,
  });
  return data;
}

export async function deleteDocument(teamId, documentId) {
  await api.delete(`/files/${documentId}`, {
    params: { teamId },
  });
}

export async function askDocumentQuestion(teamId, question) {
  const { data } = await api.post(
    '/files/ask',
    { teamId, question },
    { timeout: DOCUMENT_PROCESSING_TIMEOUT }
  );
  return data;
}