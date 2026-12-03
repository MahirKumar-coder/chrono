import { useState } from 'react';
import { tasksApi } from '../../lib/api';

export function TaskCreator({ onTaskCreated }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const handleEnhance = async () => {
    const trimmed = title.trim();
    if (trimmed.length < 2 || isEnhancing) return;

    setIsEnhancing(true);
    setError('');
    setNotice('');

    try {
      const data = await tasksApi.enhance(trimmed);

      if (data.title) setTitle(data.title);
      if (typeof data.description === 'string') setDescription(data.description);
      if (!data.enhanced && data.fallbackReason) {
        setNotice(data.fallbackReason);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || isCreating) return;

    setIsCreating(true);
    setError('');
    setNotice('');

    try {
    const data = await tasksApi.create({
      title: title.trim(),
      description: description.trim(),
    });

      setTitle('');
      setDescription('');
      onTaskCreated(data.task);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-neutral-200 rounded-md p-4 space-y-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono uppercase tracking-wider text-neutral-500">
          New Task
        </span>
        <button
          type="button"
          onClick={handleEnhance}
          disabled={title.trim().length < 2 || isEnhancing}
          className="px-2.5 py-1 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 disabled:opacity-40 border border-neutral-200 rounded transition-colors"
        >
          {isEnhancing ? 'Enhancing...' : '✦ Enhance with AI'}
        </button>
      </div>

      <input
        type="text"
        required
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={120}
        placeholder="e.g., follow up with designer"
        className="w-full px-3 py-2 text-sm text-neutral-950 placeholder:text-neutral-400 bg-neutral-50 border border-neutral-200 rounded-md focus:bg-white focus:outline-none focus:border-neutral-950"
      />

      <textarea
        rows={2}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        maxLength={2000}
        placeholder="Optional context or next steps..."
        className="w-full px-3 py-2 text-sm text-neutral-800 placeholder:text-neutral-400 bg-neutral-50 border border-neutral-200 rounded-md focus:bg-white focus:outline-none focus:border-neutral-950 resize-none"
      />

      <div className="flex items-center justify-between gap-3">
        <div className="text-xs">
          {error && <span className="text-red-600">{error}</span>}
          {!error && notice && <span className="text-amber-700">{notice}</span>}
        </div>

        <button
          type="submit"
          disabled={!title.trim() || isCreating}
          className="px-4 py-1.5 text-xs font-medium text-white bg-neutral-950 hover:bg-neutral-800 disabled:opacity-40 rounded-md transition-colors"
        >
          {isCreating ? 'Adding...' : 'Add Task'}
        </button>
      </div>
    </form>
  );
}