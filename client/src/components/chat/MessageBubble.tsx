import type { ChatMessage } from '@/lib/types';
import CitationCard from './CitationCard';

export default function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[75%] rounded-2xl rounded-tr-sm bg-gray-900 px-4 py-2.5 text-sm text-white">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start">
      <div className="max-w-[80%] flex flex-col gap-2">
        <div className="rounded-2xl rounded-tl-sm bg-white border border-gray-200 px-4 py-2.5 text-sm text-gray-800 leading-relaxed">
          {message.content}
        </div>
        {message.sources && message.sources.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <p className="text-xs text-gray-400 px-1">Sources</p>
            {message.sources.map((source) => (
              <CitationCard key={source.chunkId} source={source} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
