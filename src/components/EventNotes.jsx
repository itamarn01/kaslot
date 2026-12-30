const NOTE_STYLES = {
    general: { label: '📌 הערה', className: 'bg-sky-500/10 border-sky-500/30 text-sky-200' },
    partners: { label: '🤝 הערה לשותפים', className: 'bg-violet-500/10 border-violet-500/30 text-violet-200' },
    personal: { label: '✉️ הערה אישית', className: 'bg-amber-500/10 border-amber-500/30 text-amber-200' },
};

export default function EventNotes({ general, partners, personal }) {
    const notes = Object.entries({ general, partners, personal }).filter(([, text]) => text);
    if (notes.length === 0) return null;

    return (
        <div className="mt-3 space-y-2">
            {notes.map(([type, text]) => (
                <div key={type} className={`border rounded-lg px-3 py-2 text-xs ${NOTE_STYLES[type].className}`}>
                    <span className="font-bold">{NOTE_STYLES[type].label}: </span>
                    <span className="whitespace-pre-wrap break-words">{text}</span>
                </div>
            ))}
        </div>
    );
}
