# Roadmap

Separado por sistema. Cada seção tem o que já foi feito e o que falta.

## Projeto principal (homelab + IA para o NOC)

- [x] Base de IA local: Ollama na GPU + Open WebUI
- [x] Serviços de NOC no laboratório: NetBox (IPAM), GLPI (chamados), Zabbix (monitoramento)
- [x] Integrações NetBox → Zabbix e Zabbix → GLPI
- [x] Publicação segura dos serviços (proxy na nuvem, sem portas abertas na rede local)
- [ ] **Fechar o monitoramento** do backbone (ver [Zabbix](#zabbix))
- [ ] **Agente de IA (OpenClaw) em VM isolada**, com snapshot antes de cada skill e tokens **somente leitura** ([guia](../servicos/openclaw/README.md))
  - [x] VM com firewall de saída fechado, usuário sem sudo, Docker rootless, gateway em loopback, token como SecretRef
  - [x] Modelo local (gemma4:12b, 32K) respondendo pela API nativa do Ollama
  - [x] Sandbox `all` (sem rede, raiz somente leitura, sem root), ferramentas de shell/arquivos/web negadas, `security audit` sem críticos
  - [x] Zabbix somente leitura: função com lista de permissões (11 métodos `.get`), MCP `zabbix-mcp` em modo leitura com 8 ferramentas expostas, firewall só VM → Zabbix
  - [x] Instruções do agente para o papel de N2 (PT-BR, só diagnóstico, sem comandos de CLI)
  - [x] NetBox somente leitura (MCP oficial, sem clientes e sem histórico)
  - [x] GLPI somente leitura (só chamados do grupo NOC)
  - [x] Teste com chamado real (Zabbix → GLPI → agente): alerta ICMP abriu o chamado #4 e o agente o encontrou
  - [x] Primeiro caso de uso N2: resumir problemas ativos do Zabbix e chamados abertos no GLPI — **via workflow do n8n** (03/11): só com instruções o modelo pulava etapas e errava dados; com a ferramenta `noc_resumo`, 1 chamada e dados exatos
  - [x] Nome do host nas respostas do Zabbix (validado em 03/11 com host de teste: nome + chamado do GLPI)
  - [x] Snapshot `integracoes-funcionando`
  - [x] Painel pela VPN sem túnel SSH (03/11): Caddy HTTPS na VM, gateway ainda em loopback, `trustedProxies` + `allowedOrigins`, 443 liberada só para o notebook
  - [x] **Canal Discord da equipe** (03/11): plugin oficial na mesma versão do núcleo, só o canal do agente, só cargo NOC, só com menção, DM desligada, token como SecretRef; 15 → 5 plugins carregados ([guia](../servicos/openclaw/README.md#canal-discord-da-equipe), [servidor](../servicos/discord/README.md))
  - [ ] Resumo em horário fixo no canal de resumo (agendamento do próprio agente + `noc_resumo`)
  - [ ] Regras do canal compartilhado (sem credenciais/community, alerta de impacto em equipamento de núcleo) — validar em sessão nova
  - [ ] Testar mensagem direta ao bot (deve ser ignorada)
  - [ ] Manter o plugin Discord na mesma versão do núcleo a cada atualização; revisar se o plugin `canvas` é necessário
  - [ ] Apagar snapshots antigos da VM (thin pool `local-lvm` superalocado), incluindo o de antes do MCP do n8n
  - [ ] Limpeza pós-MCP do n8n: drop-in com `NODE_EXTRA_CA_CERTS` e linha do `.bashrc` (o `run.sh` já define a CA) e regra de saída redundante no firewall da VM
  - [ ] Revisar os avisos do update 2026.10.10 (`openclaw update cleanup --dry-run`, busca de memória sem provider) sem rodar `doctor --fix`
- [x] ~~Acesso da equipe ao Open WebUI~~ — **Open WebUI dispensado (30/10)**: o agente OpenClaw é a interface de IA; equipe acessará por canal de mensagens do agente
- [x] **n8n como orquestrador** (CT 108, [guia](../servicos/n8n/README.md)): consultas determinísticas expostas ao agente por MCP, tokens próprios fora da VM do agente
- [ ] Expandir o agente além da leitura (ações com aprovação humana, tokens de escrita mínimos e separados, registro de cada ação)
- [ ] Coleta automática das configurações para este repositório

## Proxmox (host)

- [x] VLANs (gerência e serviços), IPv6 desativado, root sem acesso remoto
- [x] RTX 3060 com driver assinado (Secure Boot ativo)
- [x] Firewall do Proxmox em todos os containers (política DROP)
- [x] Storage `ssd-dados` (LVM-Thin) e migração de Zabbix, NetBox e GLPI ([como](../proxmox/host/ssd-dados.md))
- [x] Repositório `no-subscription` (enterprise desativado)
- Atualizações: **manuais, sob demanda** (correções de segurança/bugs), com backup antes e `dkms status` antes de reiniciar quando houver kernel novo
- [x] Remover os discos antigos (`unused0`) dos CTs 104–106
- [x] Ordem de boot: NetBox/GLPI `order=1`, Zabbix `order=2,up=60` (validar no próximo reboot)
- [x] `intel-microcode` e fuso horário (America/Fortaleza)
- [x] Serviços de HA desativados (nó único)
- [x] TFA (TOTP) e chaves de recuperação no usuário administrador
- [x] Firewall do host: 8006/22 só para `redes-admin` (rede local automática do Proxmox contida na gerência)
- [x] Jobs de backup: diário (CTs 101, 104–106, 108 n8n + VM 107 OpenClaw) e semanal (Ollama) no HD, com retenção e repetir perdidos
- [x] Cópia semanal criptografada para o Google Drive (conta dedicada, `drive.file` + `crypt`)
- [x] Versão nova do `backup-offsite.sh` (envio único, CTs + VMs) instalada e validada: 23,8 GiB a ~16,7 MiB/s (29/10)
- [x] Teste de restauração a partir do Drive: CT 103 baixado, `zstd -t` ok, restaurado como 903 sem rede, Open WebUI subiu (30/10)
- [ ] Repetir o teste de restauração periodicamente (ex.: a cada 3 meses, alternando o CT)
- [x] Limpeza do HD antigo (backups e ISOs do servidor anterior)

## Segundo host Proxmox (POP) — em produção (15/11)

Host 24/7 (i7-10700, 32 GB, RX 580) no POP principal do provedor, na DMZ do roteador de borda (/30, sem VLAN, IP privado mascarado pelo NAT da DMZ). Planejado em 10/11 só para a VM do OBS; em 13/11 passou a receber os CTs/VMs do projeto.
- [x] Decisão (13/11): migram **todos os CTs/VMs, exceto o Ollama (CT 102)**, que depende da RTX 3060; mesmo padrão de VLANs (1050 gerência, 1010 serviços — 10.0.10.0/24 mantida), muda só o IP do host
- [x] Proxmox 9.2 instalado e rede criada no roteador da DMZ (15/11)
- [x] Migração executada (15/11): CTs 101, 104, 105, 106, 108 e VM 107 no host novo, HD e SSD de dados movidos; serviços publicados ok
- [x] Túnel com o proxy da Oracle em **CT próprio** (`wg-gw`, CT 100, 10.0.10.254, VLAN 1010) com masquerade — o NAT direto no host não funcionava com o firewall dos CTs; o túnel do roteador de borda saiu (15/11)
- [ ] Persistir a regra `DOCKER-USER` do GLPI para a nova origem do túnel e conferir travas parecidas nos CTs 104/105/108
- [ ] Testar n8n (IXC/Discord) e integrações por IP privado
- [ ] Jobs de backup no host novo (diário 100, 101, 104–109, 111, 112) + cópia criptografada no Drive, checagem do n8n e teste de restauração
- [ ] OpenClaw (VM 107) sem LLM até o Ollama voltar — definir também o novo acesso ao painel (VPN do notebook desativada)
- [ ] Limpeza: peer antigo no proxy da Oracle e restos da faixa do túnel antigo; host antigo fora do cluster de storage, com faixa nova na VLAN 1010
- [ ] Revisar `redes-admin` com a origem real a partir do POP
- [x] VM do OBS (16/11): host levado ao POP, IOMMU + VFIO, VM 109 Windows 11 com a RX 580 em passthrough e primeira live no ar — [servicos/obs-lives](../servicos/obs-lives/README.md)
- [ ] VM 109: backup diário, teste do reset bug da RX 580, backup das cenas do OBS e monitoramento no Zabbix
- [x] Host antigo (`servidor`) formatado com Windows (17/11): deixou de ser host Proxmox
- [x] VM 109: playlist com músicas comerciais por período do dia (manhã sem remix) e pedidos de música por QR Code só na rede interna (decididos em 17/11, em produção 17–18/11)

## Lives / TV Play — sistema de interação (18/11)

Grade automática, música por período, tela "Sem Sinal" e retransmissão por link na [VM obs-lives](../servicos/obs-lives/README.md); pedidos por QR e painel admin no [CT 111 pedidos](../servicos/pedidos/README.md).
- [x] Retransmissão por link pelo painel, testada com live real (18/11)
- [x] F1 painel admin (HTTPS, 2FA, papéis, auditoria) · F2 página pública em tempo real (SSE) · F3 agentes com token no cabeçalho + SSE (18/11)
- [ ] Usuário visualizador do marketing + certificado no PC dele
- [ ] Validar saída automática do Jornal, Missa de domingo e failover das câmeras
- [ ] F4 recados moderados e enquetes · F5 backup do CT 111, alertas no Zabbix e métricas no Grafana

## MDM dos celulares corporativos (em teste, 19/11)

Headwind MDM Community na **VM 112** do host do POP, para os celulares Android (Samsung) da empresa — [servicos/mdm](../servicos/mdm/README.md).
- [x] VM 112 (Ubuntu 24.04, Secure Boot) com hardening e firewall IN/OUT em DROP; Headwind 7.04 com Tomcat 10/Postgres/MQTT só em localhost, push por polling (19/11)
- [x] Primeiro aparelho cadastrado por QR Code (Device Owner); **One UI + Headwind em modo de fundo, sem modo permissivo** validado — apps não liberados pedem a senha do administrador (19/11)
- [x] Caminhos HTTP do agente levantados para a allowlist da produção (19/11)
- [ ] Testar as restrições Android uma a uma (hotspot já aplicada); conferir Telefone/Configurações
- [ ] Conta nominal + 2FA no painel, `admin` desativado
- [ ] Produção: domínio, certificado, Nginx com allowlist, dst-nat 443, migração do aparelho de teste por "Novo URL do servidor"
- [ ] Backup (VM + dump do Postgres), janela de manutenção, Zabbix, NetBox/GLPI e termo de uso (LGPD)

## Portal do colaborador — Frappe HR (piloto, 20–21/11)

Escalas por setor e solicitações ao RH/DP no **CT 113** do host do POP, com login pelo AD — [servicos/frappe-rh](../servicos/frappe-rh/README.md).
- [x] Fase 1: CT 113 (Debian 13, Docker), imagem própria Frappe v16 + ERPNext + HRMS, HTTPS com certificado da CA do AD, firewall com entrada em DROP (20/11)
- [x] Fase 2: login LDAPS pelo AD, papéis pelos grupos padronizados, departamentos do piloto (21/11)
- [x] Fase 3: turnos, feriados, escala migrada da planilha (nov–dez), colaborador vê só o mês atual aprovado, workflow de aprovação do RH (21/11)
- [ ] Escalas de janeiro a abril e dos demais colaboradores do piloto
- [ ] Fase 4: Documento RH (só RH/DP — LGPD) e Solicitação de Escala, com workflows
- [ ] Fase 5: regras CLT, notificações, backup criptografado + vzdump e teste de restauração
- [ ] Origem (NAT) dos PCs no firewall · NetBox e Zabbix (ICMP + 443) · reduzir os papéis do usuário do MCP

## Active Directory — padronização de grupos (20/11)

Um conjunto de grupos por **setor** ou **função** (`SETOR_*`, `FUNCAO_*`, `GAS_*`) lido por todos os sistemas com login pelo AD.
- [x] Levantamento geral do domínio, lixeira do AD ativada e backup das ACLs do File Server (20/11)
- [x] Contas de teste/inativas desativadas e movidas para uma OU própria (20/11)
- [x] Lotes 1–3: OU `GRUPOS`, grupos renomeados (SID mantido) ou criados no padrão, grupos sem uso apagados — **todos os grupos da empresa no padrão** (20/11)
- [x] Permissões do File Server revisadas nas pastas com grupos antigos; pastas travadas destravadas (20/11)
- [ ] Testes de acesso dos usuários após logoff/logon e primeiro logon das contas novas
- [ ] Definir o setor das contas ainda sem grupo e os donos de algumas pastas com os gestores
- [ ] Caminhos longos (> 260) numa pasta do File Server; pastas ainda sem SISTEMA
- [ ] Ligar os demais sistemas (GLPI, Zabbix, Grafana, NetBox) aos grupos novos

## Home page do suporte (em planejamento, 17/11)

Página inicial do navegador dos PCs do suporte, para achar a causa de um problema rápido.
- [ ] Alertas ativos de fibra/CTOs puxados do n8n (Postgres `noc`) — conferir se o banco guarda o status online/offline
- [ ] Alertas ativos dos rádios — **rádios já no Zabbix (21/11)**; falta levar os alertas para a página
- [ ] Acesso pelo IP interno com certificado emitido pela CA do AD (página segura nas máquinas do domínio)

## Rede dos containers (saída para a internet)

- Decisão: **só o Zabbix tem saída permanente** (ICMP/SNMP do backbone pelo NAT do IP público — os equipamentos só aceitam esse IP); os demais saem **apenas para atualizar** (apt, imagens Docker, modelos, npm/uv)
- [ ] Aplicar o padrão nos CTs 101–106 (`policy_out: DROP` + DNS/NTP/HTTP/HTTPS só quando atualizar; regras internas já existentes)
- [ ] Zabbix: saída própria para ICMP e SNMP (UDP 161 + portas específicas por equipamento)
- [ ] DNS dos CTs no MikroTik (gateway da VLAN) em vez de resolvedor externo

## Zabbix

- [x] Zabbix 7.0 LTS com PostgreSQL ajustado para pouca escrita, em SSD dedicado
- [x] Communities como macros secretas
- [x] Publicado no proxy (Access List, `/api_jsonrpc.php` bloqueado) com MFA
- [x] Porta e community SNMP por equipamento vindas do NetBox (config context)
- [x] Config context global aplicado a **todos** os devices com a tag `zabbix` (`zabbix-padrao-icmp`, 30/10)
- [x] Equipamentos já sincronizados com SNMP ok (local context em cada um)
- [ ] Restante do backbone (~20 equipamentos) com a tag `zabbix`
- [ ] Testar `bulk: 1` no equipamento atrás de NAT (manter `0` se der timeout)
- [x] ~~Template para o modelo NetEngine 8000~~ — template vem do config context (30/10)
- [ ] Role própria para a conta do sync (sair do Super admin)
- [ ] Avaliar SNMPv3 nos equipamentos principais

**Expansão para ~450 dispositivos do provedor (~50 SNMP, ~400 ICMP)** — cadastro pelo NetBox, entrada no Zabbix pelo sync
- [x] Template **padrão = ICMP Ping** para todo device com a tag `zabbix`; SNMP e templates específicos só por exceção no **contexto local** (`templates_config_context` + `overrule`, 30/10)
- [x] Rádios do painel de monitoramento antigo no NetBox (290: rádios + ONUs de torre, site = torre, pai no custom field `uplink`) e no Zabbix (256 por ICMP, em 4 lotes por POP) — 21/11
- [x] Filtro do sync sem `status`: o status do NetBox desativa/apaga o host (21/11)
- [x] Conferência com o UNMS Legacy (fonte da verdade): coordenadas de 7 torres, modelo de 62 rádios, site de 30, MAC em 204 interfaces `mgmt` e 6 rádios que faltavam (21/11)
- [x] IPAM organizado: prefixos de gerência dos rádios (2 containers /16 + 30 /24 + /30 de PTP), plataforma em 240 devices, IX.br como circuito (dados do PeeringDB), torres sem uso aposentadas (21/11)
- [x] Alerta de vencimento de licença (renovação manual) — campo no NetBox → macro pelo sync → template Script no Zabbix (21/11)
- [ ] NetBox: prefixos das faixas 10.x restantes, organização dos sites incompletos, circuitos de trânsito, VLANs nas interfaces e cabos do backbone
- [ ] Lote 2: switches e OLTs que são pais dos rádios, e o `uplink` restante
- [ ] Dependências de triggers (equipamento atrás de POP/concentrador não alerta se o pai cair) e severidade por função, para não abrir dezenas de chamados no GLPI numa queda
- [x] CT 104 dimensionado (30/10): 4 núcleos, 6 GB, 80 GB; `StartPingers=5` e caches em `zabbix_server.d/90-escala.conf`; PostgreSQL `shared_buffers` 1 GB
- [ ] Decidir sobre a disponibilidade: o servidor é um PC com dual boot (no Windows = NOC sem monitoramento)
- [x] Inventário do host vindo do NetBox (coordenadas, site, fabricante, modelo, serial) + widget **Geomap** (03–04/11)
- [x] Coordenada **do site** herdada pelos devices (04/11)
- [ ] Coordenadas em todos os sites (POPs/torres)
- [x] Topologia pai/filho dos rádios importada da árvore do painel antigo (custom field `uplink`, 21/11)
- [ ] Dependências de triggers a partir do `uplink`; Network Map depois

**Novos serviços (depois)**
- [x] Grafana (CT 114, plugin do Zabbix com usuário somente leitura) — no ar desde 23/11 ([guia](../servicos/grafana/README.md))
  - [x] Decidido: dashboards do NOC no Grafana — o Zabbix 7.0 não importa dashboard global pela interface (só no 8.0)
  - [x] LXC leve (SSD de dados, 1 GB) dentro dos limites de RAM do host
  - [x] Usuário de API próprio no Zabbix (lista de permissões só `.get`) + firewall
  - [x] Instalação (apt) + plugin do Zabbix
  - [x] Painel executivo de atendimento (Postgres `noc`, usuário só leitura) com JSON versionado ([dashboard](../servicos/grafana/dashboards/atendimento-opa-suite.json), 27/11)
  - [ ] Exportar para cá os dashboards do NOC (visão geral, topologia, TVs)
  - [ ] Backup, travamento de saída do CT e publicação no proxy com Access List
- [ ] Serviços pessoais (TeamSpeak/CS2) em VLAN separada, fora da documentação da empresa

## NetBox

- [x] Restaurado do servidor antigo, convertido para não privilegiado
- [x] Custom fields e tag para a integração; token v2 restrito por IP
- [x] Config context global + local context por equipamento
- [x] Publicado no proxy (Access List) com tokens só da rede interna
- [ ] Permissões por objeto para a conta `zabbix-sync` (sair do superuser)
- [ ] Cadastrar o serial dos devices (alimenta `{$HW_SERIAL}` no Zabbix)

## GLPI

- [x] Restaurado do servidor antigo, firewall `DOCKER-USER` e cron em modo CLI
- [x] Publicado no proxy (Access List, APIs bloqueadas) com 2FA
- [x] **GLPI-Agent nos PCs do domínio** (10/11): GPO com script de inicialização assinado (política `RemoteSigned`), MSI com hash conferido e fonte interna primeiro, SSL validado no domínio público ([guia](../servicos/glpi/README.md#glpi-agent-nos-pcs-do-domínio))
- [ ] Conferir a chegada dos PCs no inventário
- [ ] HTTPS interno (tokens ainda em HTTP dentro da VLAN)
- [ ] Avaliar `cron_limit` 5 → 10
- [ ] Trocar as senhas do MariaDB

## Integrações

**NetBox → Zabbix** ([netbox-zabbix-sync](../servicos/netbox-zabbix-sync/README.md))
- [x] Hosts criados a partir do inventário (tag, grupo `site/role`, template do tipo)
- [x] `usermacro_sync = "full"` e patch do bug da macro secreta
- [ ] Reaplicar o patch a cada atualização — ou atualizar quando corrigido no projeto (abrir issue)

**Zabbix → GLPI** ([zabbix-glpi](../servicos/zabbix-glpi/README.md))
- [x] Abertura, acompanhamento e solução automática de chamados (validado de novo após a migração e o proxy)
- [x] Reteste em 29/10 após recriar a macro global `{$GLPI.APP_TOKEN}` apagada por engano
- [ ] Revogar o token de API usado na configuração e limpar o arquivo de segredos temporário
- [ ] Migrar para a API nova do GLPI (OAuth) antes da remoção da legada

## Proxy (Oracle Cloud + NPM)

- [x] Instância ARM, IP reservado, firewall em duas camadas
- [x] Túnel WireGuard dedicado até o MikroTik; painel do NPM só pela VPN
- [x] Zabbix, NetBox e GLPI só para os IPs da empresa (Open WebUI público até 30/10 — host do proxy desativado)
- [ ] SSH pela VPN e remover a regra pública da porta 22

## IA (Ollama)

- [x] Ollama em LXC não privilegiado com a GPU
- [x] ~~Open WebUI publicado com HTTPS~~ → desativado em 30/10 (CT 103 parado, fora do backup e do proxy; apagar na Consolidação)
- [x] RAM do CT 102 conferida (30/10): 8 GB, modelo 100% na GPU, uso real ~2 GB
- [ ] Ollama (CT 102) sem host desde 17/11 — o `servidor` foi formatado com Windows; OpenClaw segue sem LLM

## n8n (orquestração do NOC)

- [x] CT 108 não privilegiado com Docker, Caddy `tls internal`, firewall IN/OUT fechado (03/11)
- [x] Saída para a internet só durante instalação/atualização (exceção 03/11: IXC e API do Discord, só 443, para a verificação de CTOs)
- [x] Tokens próprios somente leitura (Zabbix, NetBox com IP, GLPI com cliente de API + grupo NOC), escrita negada nos três
- [x] Workflow `noc_resumo` + `mcp_noc` (MCP Server Trigger com Bearer) ligados ao OpenClaw
- [x] Backup diário + cópia semanal no Drive
- [x] Checagem semanal de versão e avisos de segurança → Zabbix; script de atualização com snapshot
- [ ] Tokens diretos de Zabbix/NetBox/GLPI na VM do agente: **mantidos por enquanto** (detalhe de host); revisar na Consolidação
- [x] **Verificação de CTOs** (IXC → Postgres → Discord, [guia](../servicos/n8n/verificacao-ctos/README.md), 03/11): mapa cliente → CTO → PON, alerta de PON (≥ 5 e ≥ 30%) antes do de CTO (≥ 2 e ≥ 60%), mensagem única editada (novo → agravado → normalizado), testado em produção
- [ ] Verificação de CTOs: conferir publicação dos 4 fluxos; calibrar limites com alertas reais; título "normalizada"
- [ ] Ferramenta MCP `cto_alerta` para o agente responder sobre os alertas
- [ ] Relatórios de cadastro (fibra sem ONU, ONUs de clientes inativos ocupando porta, CTOs sem coordenada) · aviso de falha dos fluxos pelo Zabbix · limpeza periódica da tabela `quedas`
- [ ] Alertas de rádio
- [x] **Atendimento Opa Suite** ([guia](../servicos/n8n/opa-suite/README.md), 27/11): catálogos diários + atendimentos a cada 5 min (janelas de abertura e encerramento, paginação de 1000), carga histórica manual, Postgres central no [CT 115](../servicos/postgres-noc/README.md), painel executivo para a diretoria; RAM do CT 108 para 4 GB
- [x] Painel de atendimento v2 no modelo visual do NOC (Business Text), TMA/TME em horas e filtros no próprio painel (28/11)
- [x] Gestão do suporte (01/12): abas Turnos, Resolutividade, Desempenho individual e Qualidade; fluxos de mensagens (TME/TMR), clientes pseudonimizados, OS do IXC e escala do Frappe
- [ ] Gestão do suporte: rodar a migração 002, importar os 5 fluxos novos e fazer a primeira carga
- [ ] Atendimento: horário comercial real pelo endpoint de períodos · aviso no Zabbix se o sync parar · 30 dias anteriores carregados para a comparação entre períodos
- [ ] Importar a CA do Caddy do n8n no notebook de administração
- [ ] Segunda ferramenta: detalhe de um host
- [ ] Fluxos de escrita com aprovação humana

## MCP-HUB (CT 119)

- [x] Ferramentas de migração de OLT (`ixc_migracao_*`, 30/12/2026): retrato da rota, desautorizar e autorizar com prévia e confirmação, até 16 ONUs por lote, parada após 2 falhas seguidas; sem dados de localização
- [x] Teste real com 1 ONU: desautorizada, vista nas pendentes, autorizada de volta e reconectada
- [x] Ajuste que confere o resultado nas pendentes quando o IXC não confirma a ação (instalado em 30/12)
- [ ] `ixc_sinal_caixa`: sinal por CTO ou rota (valor gravado no IXC, só leitura) — pronto e testado, falta instalar
- [ ] Leitura do sinal na hora pela API (ainda não confirmada)
- [ ] Testar um lote (uma caixa) antes de migrar uma rota inteira
- [ ] Conferir registros antigos na OLT antes de migrar (causam "onu already exist")

## Consolidação (final do projeto)

Rodada de testes de segurança e de uso no dia a dia, antes de considerar o projeto concluído.

**Segurança**
- [ ] Varredura de portas de fora (4G) e de dentro (VLAN 1010): só o esperado aberto
- [ ] Revisão de firewall (Proxmox `.fw`, `DOCKER-USER`, Access Lists do NPM) contra a documentação
- [ ] Revisão de tokens e usuários de API: permissões mínimas, IP restrito, rotação dos antigos
- [ ] Teste do agente OpenClaw contra *prompt injection* (texto malicioso em chamado/descrição do NetBox) e tentativa de escrita
- [ ] Cabeçalhos HTTPS, TLS e MFA dos serviços publicados
- [ ] Atualizações pendentes e avisos de segurança (Proxmox, CTs, VM, Docker)
- [ ] Restauração completa simulada (servidor perdido, só Drive + Kaspersky)

**Uso no dia a dia**
- [ ] Rotina do NOC usando os sistemas por uma semana e anotar atritos
- [ ] Alertas: ruído, falsos positivos, chamados duplicados
- [ ] Acessos da equipe (canal do agente, Grafana) com contas próprias
- [ ] Documentação final revisada (README, roadmap, segundo cérebro)

## Próximo passo

0. **MDM (19/11):** testar as restrições no aparelho de teste uma a uma → conta nominal + 2FA → produção (domínio, certificado, allowlist no Nginx, dst-nat).
0. **Portal do colaborador (21/11):** escalas restantes do piloto → Fase 4 (Documento RH e Solicitação de Escala) → origem (NAT) dos PCs no firewall, backup, NetBox e Zabbix do CT 113.
0. **Lives / TV Play (18/11):** usuário visualizador do marketing; validar saída do Jornal, Missa de domingo e failover das câmeras; depois F4 (recados e enquetes). No host do POP: `DOCKER-USER` do GLPI e jobs de backup; definir onde o LLM do agente volta a rodar.
1. **Zabbix em escala (~450 dispositivos):** dependências/severidades, filtro de interfaces no LLD e importação CSV no NetBox (ICMP padrão e dimensionamento do CT 104 concluídos em 30/10).
2. Política de saída dos containers (egress) — o Zabbix vai precisar alcançar as novas redes.
3. ~~Primeiro caso de uso N2~~ (feito via n8n, 03/11) · ~~canal Discord~~ (03/11); ~~alertas de fibra no Discord~~ (03/11, direto pelo n8n); próximo no agente: resumo em horário fixo no canal e a ferramenta `cto_alerta`.
4. ~~Grafana~~ (CT 114, 23/11; painel de atendimento da diretoria em 27/11) → acesso da diretoria (contas Viewer + proxy) e exportar os dashboards do NOC; depois serviços pessoais em VLAN separada.
5. Consolidação: testes de segurança e de uso.
