{ pkgs ? import <nixpkgs> {} }:

pkgs.mkShell {
  packages = with pkgs; [
    nodejs_24
    python3
    gnumake
    gcc
    pkg-config
  ];

  # Wymagane na NixOS, aby natywne dodatki C++ (takie jak better-sqlite3)
  # znalazły libstdc++.so.6 podczas uruchamiania w Node.js
  env = {
    LD_LIBRARY_PATH = pkgs.lib.makeLibraryPath [
      pkgs.stdenv.cc.cc.lib
    ];
  };
}
