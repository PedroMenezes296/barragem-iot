import type { Reading } from "@/types/domain";

export function resistiveStatusLabel(state: Reading["resistiveState"]): string {
  switch (state) {
    case "seco":
      return "Água não alcançou a faixa sensível";
    case "faixa_coberta":
      return "Faixa sensível coberta — limite de medição";
    case "sem_calibracao":
      return "Sensor resistivo sem calibração";
    case "sem_dados":
      return "Leitura resistiva indisponível";
    case "na_faixa":
      return "Altura desde o fundo · faixa calibrada";
    default:
      return "Sem referência calibrada ao fundo";
  }
}
