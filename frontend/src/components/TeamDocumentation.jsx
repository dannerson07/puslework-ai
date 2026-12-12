import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  askDocumentQuestion,
  deleteDocument,
  listDocuments,
  uploadDocument,
} from '@/services/documentService';

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export default function TeamDocuments({ teamId }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [listError, setListError] = useState('');
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState('');
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [questionError, setQuestionError] = useState('');
  const [answer, setAnswer] = useState('');
  const [sources, setSources] = useState([]);
  const [deletingId, setDeletingId] = useState(null);
  const fileInput = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setListError('');
    setDocuments([]);
    setQuestion('');
    setQuestionError('');
    setAnswer('');
    setSources([]);

    listDocuments(teamId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setDocuments(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setListError(
            error.response?.data?.error || 'Could not load this team’s documents.'
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [teamId]);

  async function handleUpload(event) {
    event.preventDefault();
    setActionError('');
    setSuccess('');

    if (!selectedFile) {
      setActionError('Choose a PDF to upload.');
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setActionError('Choose a PDF file.');
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setActionError('The PDF must be 10 MB or smaller.');
      return;
    }

    setUploading(true);

    try {
      const uploaded = await uploadDocument(teamId, selectedFile);
      setDocuments((current) => [uploaded, ...current]);
      setSelectedFile(null);
      if (fileInput.current) fileInput.current.value = '';
      setSuccess('PDF uploaded successfully.');
    } catch (error) {
      setActionError(error.response?.data?.error || 'Could not upload the PDF.');
    } finally {
      setUploading(false);
    }
  }

  async function handleAsk(event) {
    event.preventDefault();
    setQuestionError('');
    setAnswer('');
    setSources([]);

    const trimmedQuestion = question.trim();

    if (!trimmedQuestion) {
      setQuestionError('Enter a question.');
      return;
    }

    setAsking(true);

    try {
      const result = await askDocumentQuestion(teamId, trimmedQuestion);
      setAnswer(result.answer);
      setSources(result.sources);
    } catch (error) {
      setQuestionError(
        error.response?.data?.error || 'Could not answer the question.'
      );
    } finally {
      setAsking(false);
    }
  }

  async function handleDelete(document) {
    if (deletingId) return;

    if (!window.confirm(`Delete "${document.filename}" from this team?`)) {
      return;
    }

    setActionError('');
    setSuccess('');
    setDeletingId(document._id);

    try {
      await deleteDocument(teamId, document._id);
      setDocuments((current) =>
        current.filter((item) => item._id !== document._id)
      );
      setAnswer('');
      setSources([]);
      setSuccess('Document deleted.');
    } catch (error) {
      setActionError(
        error.response?.data?.error || 'Could not delete the document.'
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Team documents</CardTitle>
      </CardHeader>

      <CardContent className="grid gap-5">
        <form onSubmit={handleUpload} className="grid gap-3">
          <div className="grid gap-2">
            <Label htmlFor="team-document">Upload a PDF (up to 10 MB)</Label>
            <Input
              ref={fileInput}
              id="team-document"
              type="file"
              accept=".pdf,application/pdf"
              onChange={(event) => {
                setSelectedFile(event.target.files?.[0] ?? null);
                setActionError('');
                setSuccess('');
              }}
            />
          </div>

          {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
          {success && <p role="status" className="text-sm">{success}</p>}

          <Button type="submit" disabled={uploading || !selectedFile} className="w-fit">
            {uploading ? 'Uploading…' : 'Upload PDF'}
          </Button>
        </form>

        <section aria-label="Uploaded documents">
          {loading ? (
            <p role="status">Loading documents…</p>
          ) : listError ? (
            <p role="alert" className="text-sm text-destructive">{listError}</p>
          ) : documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">No documents uploaded yet.</p>
          ) : (
            <ul className="grid gap-2">
              {documents.map((document) => (
                <li key={document._id} className="rounded-lg border border-border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-medium">{document.filename}</p>
                      <p className="text-sm text-muted-foreground">
                        {document.chunkCount} text chunks
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={Boolean(deletingId)}
                      onClick={() => handleDelete(document)}
                    >
                      {deletingId === document._id ? 'Deleting…' : 'Delete'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="grid gap-3 border-t border-border pt-5">
          <h2 className="text-lg font-semibold">Ask about these documents</h2>

          <form onSubmit={handleAsk} className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <div className="grid gap-2">
              <Label htmlFor="team-document-question">Your question</Label>
              <Input
                id="team-document-question"
                value={question}
                maxLength={1000}
                placeholder="What does the policy say about returns?"
                onChange={(event) => setQuestion(event.target.value)}
              />
            </div>

            <Button
              type="submit"
              disabled={asking || loading || documents.length === 0}
              className="self-end"
            >
              {asking ? 'Searching…' : 'Ask'}
            </Button>
          </form>

          {questionError && (
            <p role="alert" className="text-sm text-destructive">{questionError}</p>
          )}

          {answer && (
            <div
              className="grid gap-2 rounded-lg border border-border p-3"
              aria-live="polite"
            >
              <h3 className="font-medium">Answer</h3>
              <p className="whitespace-pre-wrap text-sm">{answer}</p>

              {sources.length > 0 && (
                <div>
                  <h4 className="mt-2 text-sm font-medium">Sources</h4>
                  <ul className="list-inside list-disc text-sm text-muted-foreground">
                    {sources.map((source) => (
                      <li key={`${source.documentId}-${source.chunkIndex}`}>
                        {source.filename}, excerpt {source.chunkIndex + 1}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </CardContent>
    </Card>
  );
}