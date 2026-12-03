# Publicar no GitHub

O codigo ja esta commitado localmente neste repositorio (`Miguel-Refrigeracao`).

A URL final desejada e:

**https://github.com/lucaslima1dev/Miguel-Refrigeracao**

## O que falta

O token do Cloud Agent consegue fazer push apenas no repositorio `AllCoffee`.
Ele **nao tem permissao para criar** repositorios novos na conta GitHub.

## Passos (no PC ou no GitHub web)

1. Abra https://github.com/new  
2. **Repository name:** `Miguel-Refrigeracao`  
3. Deixe **Public**, **sem** README / .gitignore / license (repo vazio)  
4. Clique em **Create repository**  
5. No computador da oficina (ou neste ambiente, depois que o repo existir):

```bat
cd Miguel-Refrigeracao
git remote add origin https://github.com/lucaslima1dev/Miguel-Refrigeracao.git
git push -u origin master
```

Se o remote `origin` ja existir:

```bat
git remote set-url origin https://github.com/lucaslima1dev/Miguel-Refrigeracao.git
git push -u origin master
```

Depois disso a URL final sera:

https://github.com/lucaslima1dev/Miguel-Refrigeracao
