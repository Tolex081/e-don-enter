import { Icon } from "./parts";

const columns = [["1", "4", "7", "."], ["2", "5", "8", "0"], ["3", "6", "9", "del"]];
const MOST = 13;

/** Three umbrella panels of big keys. A keyboard still works for anyone who has one. */
export function Keypad({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const press = (key: string) => {
    if (key === "del") return onChange(value.slice(0, -1));
    if (value.length >= MOST || (key === "." && value.includes("."))) return;
    onChange(value === "0" && key !== "." ? key : value + key);
  };
  return (
    <div className="keypad" role="group" aria-label="Number keys">
      {columns.map(keys => (
        <div key={keys[0]} className="panel">
          {keys.map(key => (
            <button key={key} type="button" aria-label={key === "del" ? "Delete last number" : key === "." ? "Point" : undefined} onClick={() => press(key)}>
              {key === "del" ? <Icon name="del" /> : key}</button>
          ))}
        </div>
      ))}
    </div>
  );
}
