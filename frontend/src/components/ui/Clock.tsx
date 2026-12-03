export function Digits({ value }: { value: string }) {
  return (
    <span>
      {value.split(/([:,.])/).map((part, i) =>
        /^[:,.]$/.test(part) ? (
          <span key={i}>{part}</span>
        ) : (
          <span key={i} className="tabular">
            {part}
          </span>
        ),
      )}
    </span>
  )
}
