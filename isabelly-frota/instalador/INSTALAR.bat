@echo off
chcp 65001 >nul
title Instalar Isabelly Frota
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0arquivos\instalar.ps1"
