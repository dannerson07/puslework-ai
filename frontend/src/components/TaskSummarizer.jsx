import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { summarizeTask } from '@/services/aiServices';

export default function TaskSummarizer({ description }) {
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSummarize() {
    if (loading) return;

    const text = description?.trim();

    if (!text || text.length > 5000) {
      setError(
        text
          ? 'The description must be 5,000 characters or fewer to summarize.'
          : 'Add a task description before generating a summary.'
      );
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await summarizeTask(text);
      setSummary(result);
    } catch (requestError) {
      const response = requestError.response;

      if (response?.status === 429) {
        setError('You’ve reached your summary limit. Try again in a minute.');
      } else if (response?.status === 401) {
        setError('Your session has expired. Sign in again to generate a summary.');
      } else if (requestError.code === 'ECONNABORTED') {
        setError('The summary took too long. Please try again.');
      } else {
        setError(
          response?.data?.error ||
          'Couldn’t reach the summary service. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-labelledby="task-summary-heading"
      className="mt-6 rounded-xl border border-border bg-secondary/30 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="task-summary-heading" className="text-lg font-semibold">
          AI task summary
        </h2>

        <Button
          type="button"
          variant="outline"
          onClick={handleSummarize}
          disabled={loading}
        >
          {loading ? 'Summarizing…' : summary ? 'Generate again' : 'Summarize task'}
        </Button>
      </div>

      <div role="status" aria-live="polite">
        {loading && (
          <p className="mt-3 text-sm text-muted-foreground">
            Generating your summary…
          </p>
        )}

        {summary && (
          <p className="mt-3 whitespace-pre-wrap wrap-break-word text-sm leading-6">
            {summary}
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
