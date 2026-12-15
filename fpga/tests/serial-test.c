#include <assert.h>
#include <stdio.h>
#include <string.h>

#define main firmware_main
#ifdef TEST_NIOS_SOURCE
#include "../../nn_nios/software/nn_app/main_serial.c"
#else
#include "../main_serial.c"
#endif
#undef main

static const char *input;
int alt_getchar(void) { return *input ? (unsigned char)*input++ : -1; }
int alt_putchar(int value) { return value; }
int alt_putstr(const char *value) { return (int)strlen(value); }

int main(void)
{
    long valores[7];
    char linha[MAX_LINHA];
    char longa[MAX_LINHA + 20];
    float exemplo[7] = {9, 9, 9, 9, 9, 9, 9};
    assert(N_IN == 7);
    assert(ler_inteiros("900 900 900 900 900 900 900", valores, 7) == 7);
    assert(valores[0] == 900 && valores[6] == 900);
    assert(ler_inteiros(" 1\t2 3 4 5 6 7 ", valores, 7) == 7);
    assert(ler_inteiros("0", valores, 7) == 1);
    assert(ler_inteiros("1 2 3 4 5 6", valores, 7) == 6);
    assert(ler_inteiros("1 2 3 4 5 6 7 8", valores, 7) == -1);
    assert(ler_inteiros("1 2 3 4 5 6 7 8 9 10 11 12 13 14", valores, 7) == -1);
    assert(ler_inteiros("1 2 3 4 5 6 7junk", valores, 7) == -1);
    assert(ler_inteiros("1-2 3 4 5 6 7 8", valores, 7) == -1);
    assert(ler_inteiros("2147483648 2 3 4 5 6 7", valores, 7) == -1);
    assert(ler_inteiros("-2147483649 2 3 4 5 6 7", valores, 7) == -1);
    assert(ler_inteiros("2147483647 -2147483648 0 0 0 0 0", valores, 7) == 7);
    assert(valores[0] == 2147483647L && valores[1] == (-2147483647L - 1L));
    memset(longa, '1', sizeof(longa));
    longa[sizeof(longa) - 2] = '\n';
    longa[sizeof(longa) - 1] = 0;
    input = longa;
    assert(ler_linha(linha, MAX_LINHA) == 0);
    assert(*input == 0);
    input = "1 2 3 4 5 6 7\r\n";
    assert(ler_linha(linha, MAX_LINHA) == 1);
    assert(ler_inteiros(linha, valores, 7) == 7);
    printf("Protocolo: OK; modelo atual com sete entradas de 9 = %.5f\n", prever(exemplo));
    return 0;
}
