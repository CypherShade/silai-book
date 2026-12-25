// The line under a form that says it was saved, or what went wrong [C]

export type Message = { ok: boolean; text: string } | null;

export default function FormMessage({ message }: { message: Message }) {
  if (!message) return null;
  return (
    <p role={message.ok ? 'status' : 'alert'} className={`text-sm font-semibold ${message.ok ? 'text-thread-700' : 'text-red-600'}`}>
      {message.text}
    </p>
  );
}
