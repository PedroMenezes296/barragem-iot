import type {
  ConfiguracaoAlarme,
  EstadoAlarme,
  PrevisaoMeteorologica,
  ConfiguracaoAlarmeSnapshot,
} from '@prisma/client';

// Substituto somente para testes. Cada gravação/leitura copia os documentos,
// evitando que uma mutação em memória se passe por persistência.
export function createMemoryPersistence() {
  const configurations = new Map<string, ConfiguracaoAlarme>();
  const states = new Map<string, EstadoAlarme>();
  const forecasts: PrevisaoMeteorologica[] = [];
  return {
    configurations,
    states,
    forecasts,
    configuracaoAlarme: {
      async findUnique({ where }: { where: { id: string } }) {
        return structuredClone(configurations.get(where.id) ?? null);
      },
      async create({ data }: { data: ConfiguracaoAlarme }) {
        if (configurations.has(data.id))
          throw new Error('Duplicate configuration');
        configurations.set(data.id, structuredClone(data));
        return structuredClone(data);
      },
      async upsert({
        where,
        create,
        update,
      }: {
        where: { id: string };
        create: ConfiguracaoAlarme;
        update: {
          config: { set: ConfiguracaoAlarmeSnapshot };
          referenciaDesde: Date | null;
        };
      }) {
        const old = configurations.get(where.id);
        const row = old
          ? {
              ...old,
              config: update.config.set,
              referenciaDesde: update.referenciaDesde,
            }
          : create;
        configurations.set(where.id, structuredClone(row));
        return structuredClone(row);
      },
    },
    estadoAlarme: {
      async findUnique({ where }: { where: { id: string } }) {
        return structuredClone(states.get(where.id) ?? null);
      },
      async upsert({
        where,
        create,
        update,
      }: {
        where: { id: string };
        create: EstadoAlarme;
        update: Omit<EstadoAlarme, 'id'>;
      }) {
        const row = states.has(where.id) ? { id: where.id, ...update } : create;
        states.set(where.id, structuredClone(row));
        return structuredClone(row);
      },
    },
    previsaoMeteorologica: {
      async findFirst({
        where,
      }: {
        where: {
          chave: string;
          validoAte: { gt: Date };
          consultadoEm: { lte: Date };
        };
      }) {
        return structuredClone(
          forecasts
            .filter(
              (row) =>
                row.chave === where.chave &&
                row.validoAte > where.validoAte.gt &&
                row.consultadoEm <= where.consultadoEm.lte,
            )
            .sort(
              (a, b) => b.consultadoEm.getTime() - a.consultadoEm.getTime(),
            )[0] ?? null,
        );
      },
      async create({ data }: { data: Omit<PrevisaoMeteorologica, 'id'> }) {
        const row = { ...data, id: String(forecasts.length + 1) };
        forecasts.push(structuredClone(row));
        return structuredClone(row);
      },
    },
  };
}
