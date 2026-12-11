/* main_serial.c — Nios II "servidor" da rede neural pela JTAG UART.
 * Protocolo (texto, uma linha por mensagem):
 *   PC -> FPGA : N_IN inteiros separados por espaço, cada valor multiplicado por 100
 *                (ordem do notebook: cotas da mais antiga p/ a mais recente, depois chuvas)
 *   FPGA -> PC : "R <previsao x100>"   ou   "E ENTRADAS" se vierem valores a menos
 * Ao iniciar, a FPGA envia "PRONTO". Sem printf/scanf/atof (economiza memória). */
#include "sys/alt_stdio.h"
#include "rede_nn.h"
#include "inferencia.h"

#define MAX_LINHA 200

static long x100(float v) { return (long)(v * 100.0f + (v < 0 ? -0.5f : 0.5f)); }

static void print_long(long v)
{
    char buf[12];
    int i = 0;
    if (v < 0) { alt_putchar('-'); v = -v; }
    if (v == 0) { alt_putchar('0'); return; }
    while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    while (i > 0) alt_putchar(buf[--i]);
}

static void ler_linha(char *buf, int max)
{
    int n = 0, c;
    for (;;) {
        c = alt_getchar();
        if (c < 0 || c == '\r') continue;
        if (c == '\n') break;
        if (n < max - 1) buf[n++] = (char)c;
    }
    buf[n] = 0;
}

/* devolve quantos inteiros leu (no máximo 'max') */
static int ler_inteiros(const char *s, long *out, int max)
{
    int n = 0;
    while (n < max) {
        long v = 0; int neg = 0;
        while (*s == ' ') s++;
        if (!*s) break;
        if (*s == '-') { neg = 1; s++; }
        if (*s < '0' || *s > '9') break;
        while (*s >= '0' && *s <= '9') v = v * 10 + (*s++ - '0');
        out[n++] = neg ? -v : v;
    }
    return n;
}

int main(void)
{
    char linha[MAX_LINHA];
    long v[N_IN];
    float x[N_IN];
    int i;

    alt_putstr("PRONTO\n");
    for (;;) {
        ler_linha(linha, MAX_LINHA);
        if (ler_inteiros(linha, v, N_IN) != N_IN) { alt_putstr("E ENTRADAS\n"); continue; }
        for (i = 0; i < N_IN; i++) x[i] = (float)v[i] / 100.0f;
        alt_putstr("R ");
        print_long(x100(prever(x)));
        alt_putchar('\n');
    }
}
