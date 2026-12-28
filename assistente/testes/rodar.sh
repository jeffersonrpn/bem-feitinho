#!/bin/bash
# Testa a lógica do assistente no computador, sem a placa. Precisa de g++ com C++20
set -e
cd "$(dirname "$0")/logica"
saida=$(mktemp -d)
trap 'rm -rf "$saida"' EXIT
g++ -std=c++20 -O1 -g -Wall -Wextra -Wno-maybe-uninitialized -fsanitize=address,undefined -Isimulado testes.cpp -o "$saida/testes"
"$saida/testes"
