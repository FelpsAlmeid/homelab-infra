# homelab-infra

Homelab com **IA local na GPU**, serviços de NOC (IPAM, chamados e monitoramento) e **publicação segura na internet** sem abrir portas na rede de casa.

Começou num PC comum com Proxmox VE e uma RTX 3060; desde 15/11/2026 roda num host 24/7 no POP do provedor (i7-10700, 32 GB, RX 580), com uma instância gratuita da Oracle Cloud como porta de entrada pública. Também transmite as lives da TV do provedor (OBS) com interação do público por QR Code e, em teste, gerencia os celulares corporativos (MDM). Desde 20/11/2026 também hospeda o portal interno do colaborador (escalas e RH, com login pelo AD) e, desde 27/11/2026, o painel executivo de atendimento ao cliente para a diretoria (Grafana sobre um Postgres central alimentado pelo n8n).

> Este repositório guarda configurações de referência, scripts e a documentação das decisões. Nenhum segredo é versionado: senhas, chaves e tokens ficam fora daqui (veja [Segurança](docs/seguranca.md)).

## Arquitetura

```mermaid
flowchart LR
    U[Usuário] -->|HTTPS| D[DNS do domínio]
    D --> O["Oracle Cloud (ARM)<br/>Nginx Proxy Manager + Let's Encrypt"]
    ADM[Rede da empresa / admin] --> M["MikroTik de borda<br/>DMZ"]
    M --> P

    subgraph P["Proxmox VE · host do POP 24/7 · i7-10700 · 32 GB · RX 580"]
      WG["CT 100 · wg-gw<br/>WireGuard + masquerade"]
      S["CT 101 · Samba + Syncthing"]

      subgraph NOC["NOC"]
        A["VM 107 · OpenClaw (agente)"] -->|MCP| N8["CT 108 · n8n"]
        N8 -->|leitura| Z["CT 104 · Zabbix"] & NB["CT 105 · NetBox"] & G["CT 106 · GLPI"]
        NB -->|sync| Z
        Z -->|chamados| G
        N8 -->|"escrita"| PG[("CT 115 · Postgres noc")]
        GF["CT 114 · Grafana<br/>NOC + painel da diretoria"] -->|"leitura"| PG & Z
      end

      subgraph LIVES["Lives TV Play"]
        OBS["VM 109 · OBS (Windows 11)<br/>RX 580 em passthrough"]
        PE["CT 111 · pedidos<br/>painel 2FA + página em tempo real"]
        PE <-->|"SSE · token"| OBS
      end

      HUB["CT 119 · MCP-HUB<br/>ferramentas para o Claude"]

      MDM["VM 112 · Headwind MDM<br/>celulares corporativos (teste)"]
      RH["CT 113 · Frappe HR<br/>escalas e RH (piloto)"]

      S -->|"pasta lives"| OBS
    end

    HUB -->|"API IXC · escrita com prévia + confirmação"| IXC["IXC Provedor"]
    O <-.->|"túnel WireGuard dedicado"| WG
    OPA["Plataforma de atendimento<br/>(Opa Suite, API)"] -->|"HTTPS · token só leitura"| N8
    WG --> NOC
    CAM["Câmeras IP"] -->|RTSP| OBS
    PUB["Público (rede interna)"] -->|QR Code| PE
    PCS["PCs da empresa"] -->|"HTTPS · CA interna"| RH
    RH -->|"LDAPS · grupos padronizados"| AD["Active Directory<br/>controlador de domínio"]
    CEL["Celulares Android"] -.->|"polling HTTPS · produção via dst-nat"| MDM
    OBS -->|RTMP| TV["CDN de TV do provedor"]
    A -.->|"API nativa · sem host desde 17/11"| L["CT 102 · Ollama (GPU)<br/>a realocar"]
    P -.->|"vzdump · jobs a recriar"| HD[("HD de backup")]
    HD -.->|"rclone crypt · semanal"| GD[("Google Drive<br/>conta dedicada")]
```

Detalhes em [docs/arquitetura.md](docs/arquitetura.md).

## O que tem aqui

| Pasta | Conteúdo |
|---|---|
| [`proxmox/host`](proxmox/host) | Rede com VLANs, IPv6 desativado, driver NVIDIA com Secure Boot, passthrough de GPU AMD, SSD de dados e [backup](proxmox/host/backup) |
| [`proxmox/lxc`](proxmox/lxc) | Configurações de referência dos containers |
| [`proxmox/firewall`](proxmox/firewall) | IPSets e regras do firewall do Proxmox |
| [`servicos/`](servicos) | Ollama, Samba, OBS (VM das lives), [pedidos](servicos/pedidos) (QR Code + painel admin), [MDM](servicos/mdm) (celulares corporativos), [Frappe HR](servicos/frappe-rh) (escalas e RH), NetBox, GLPI, Zabbix, OpenClaw, n8n ([atendimento Opa Suite](servicos/n8n/opa-suite/README.md)), [Grafana](servicos/grafana/README.md), [Postgres central](servicos/postgres-noc/README.md), Discord, a sincronização NetBox → Zabbix e a integração Zabbix → GLPI |
| [`oracle/`](oracle) | Proxy público: Nginx Proxy Manager, WireGuard, firewall da instância |
| [`mikrotik/`](mikrotik) | Ponta local do túnel e regras de firewall |
| [`docs/`](docs) | Arquitetura, segurança, lições aprendidas e roadmap |

## Destaques

- **IA 100% local:** Ollama em LXC não privilegiado com passthrough da GPU; modelos de 8–12B rodando inteiros na VRAM.
- **Secure Boot mantido:** módulo NVIDIA assinado com chave MOK via DKMS, reassinado a cada atualização de kernel.
- **Publicação sem portas abertas:** o roteador inicia o túnel até a nuvem; o proxy só alcança o serviço publicado.
- **Firewall por padrão fechado** em todos os containers, com grupos de acesso separados para administração e proxy.
- **Containers restaurados endurecidos:** serviços vindos de um servidor antigo convertidos de privilegiados para não privilegiados.

## Stack

Proxmox VE 9 · Debian 13 · LXC · Docker · Ollama · OpenClaw · n8n · Grafana · OBS Studio · Streamlink · Headwind MDM · Tomcat · PostgreSQL · Frappe HR / ERPNext · MariaDB · Open WebUI · NetBox · GLPI · Zabbix · Samba · WireGuard · Nginx Proxy Manager · Let's Encrypt · Oracle Cloud (ARM) · MikroTik RouterOS 7

## Status

| Etapa | Status |
|---|---|
| Host Proxmox, VLANs e hardening | ✅ |
| GPU com Secure Boot | ✅ |
| Ollama + Open WebUI | ✅ |
| Proxy na Oracle + túnel WireGuard + HTTPS | ✅ |
| NetBox e GLPI restaurados | ✅ |
| Zabbix 7.0 LTS | ✅ |
| Sincronização NetBox → Zabbix | ✅ |
| Integração Zabbix → GLPI | ✅ |
| Bancos em SSD dedicado | ✅ |
| NOC publicado no proxy (só IPs da empresa + MFA) | ✅ |
| SNMP por equipamento via NetBox (porta/community) | ✅ |
| Backbone completo no monitoramento | 🔄 |
| Rádios do provedor no NetBox e no Zabbix (290 cadastrados, 256 monitorados) | ✅ |
| Agente de IA (OpenClaw) em VM isolada, com Zabbix, NetBox e GLPI somente leitura | ✅ |
| Backup local + cópia criptografada fora do PC | ✅ |
| n8n orquestrando o resumo do NOC para o agente (MCP, tokens próprios somente leitura) | ✅ |
| Checagem semanal de versão/avisos do n8n no Zabbix | ✅ |
| Segundo host Proxmox no POP (24/7) com os CTs/VMs migrados e túnel WireGuard em CT próprio | ✅ |
| Jobs de backup recriados no host do POP | 🔄 |
| VM do OBS (Windows 11, RX 580 em passthrough) transmitindo 24/7 para o CDN de TV | ✅ |
| Lives: grade automática, música por período, tela "Sem Sinal" e retransmissão por link | ✅ |
| Pedidos de música por QR, painel admin com 2FA e página em tempo real ([CT 111](servicos/pedidos/README.md)) | ✅ |
| Recados moderados e enquetes nas lives (F4) | ⏳ |
| MDM dos celulares corporativos (Headwind, [VM 112](servicos/mdm/README.md)) — teste com 1 aparelho | 🔄 |
| Grupos do AD padronizados por setor/função (base do login dos sistemas) | ✅ |
| Portal do colaborador ([Frappe HR, CT 113](servicos/frappe-rh/README.md)) — piloto de escalas com login pelo AD e aprovação do RH | 🔄 |
| IA local de volta (host antigo formatado em 17/11; agente sem LLM) | ⏳ |
| Grafana para o NOC ([CT 114](servicos/grafana/README.md)) — Zabbix somente leitura | ✅ |
| Atendimento: plataforma de atendimento → n8n → Postgres central ([CT 115](servicos/postgres-noc/README.md)) → [painel executivo](servicos/grafana/README.md#atendimento-ao-cliente--opa-suite) para a diretoria | ✅ |
| MCP-HUB (CT 119): migração de ONUs entre OLTs pelo IXC, testada com 1 ONU em 30/12/2026 | 🔄 |
| Acesso da diretoria ao Grafana (contas Viewer + publicação no proxy) | ⏳ |

Legenda: ✅ concluído · 🔄 em andamento · ⏳ pendente. Atualizado em 27/11/2026.

Roadmap por sistema (Proxmox, Zabbix, NetBox, GLPI, integrações, proxy, IA, n8n e lives) em [docs/roadmap.md](docs/roadmap.md).

### Próximos passos

1. MDM: testar as restrições no aparelho de teste uma a uma; conta nominal + 2FA no painel; depois produção (domínio, certificado, allowlist no Nginx, dst-nat).
2. Lives: usuário visualizador do marketing no painel; validar a saída automática do Jornal, a Missa de domingo e o failover das câmeras; depois recados e enquetes (F4).
3. Portal do colaborador (Frappe HR): escalas restantes do piloto; Fase 4 (Documento RH e Solicitação de Escala); confirmar a origem (NAT) dos PCs no firewall; backup, NetBox e Zabbix do CT 113.
4. Host do POP: persistir a regra `DOCKER-USER` do GLPI e recriar os jobs de backup (incluindo VM 109, CT 111, VM 112 e CT 113).
5. Definir onde o LLM do agente volta a rodar.
6. Zabbix em escala: switches/OLTs pais dos rádios no NetBox (lote 2), **dependências de triggers pelo `uplink`** e severidades, filtro de interfaces no LLD.
7. Painel de atendimento: contas Viewer da diretoria, publicação do Grafana no proxy, carga dos 30 dias anteriores (comparação entre períodos) e CTs 114/115 nos jobs de backup.
8. Consolidação (testes de segurança e de uso).

## Telas

| Proxmox | Zabbix |
|---|---|
| ![Proxmox](docs/img/proxmox-sumario.png) | ![Zabbix](docs/img/zabbix-global-view.png) |
| **NetBox** | **GLPI** |
| ![NetBox](docs/img/netbox-dashboard.png) | ![GLPI](docs/img/glpi-dashboard.png) |

> Capturas com nomes de hosts, IPs e objetos ocultados.

## Como usar estes arquivos

Os arquivos `*.example` são modelos: copie sem o sufixo e troque os valores entre `<...>`. Os comandos assumem Proxmox VE 9 / Debian 13.

## Licença

[MIT](LICENSE)
