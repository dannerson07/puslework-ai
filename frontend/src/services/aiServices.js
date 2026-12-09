import api from '@/lib/api';

export async function summarizeTask(description) {
  const { data } = await api.post(
    '/ai/summarize',
    { description },
    { timeout: 45000 }
  );

  return data.summary;
}