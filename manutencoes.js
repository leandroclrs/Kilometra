// ======================================
// KILOMETRA - MANUTENÇÕES
// ======================================

const CHAVE_MANUTENCOES = "kilometra_manutencoes";

// Carregar registros
function carregarManutencoes() {
    return JSON.parse(localStorage.getItem(CHAVE_MANUTENCOES)) || [];
}

// Salvar registros
function salvarManutencoes(registros) {
    localStorage.setItem(CHAVE_MANUTENCOES, JSON.stringify(registros));
}

// Apaga as manutenções de veículos que não existem mais na lista de veículos.
// Se dois veículos tiverem o mesmo nome, as manutenções só somem quando os dois forem excluídos.
function limparManutencoesOrfas() {
    if (typeof carros === "undefined") return;

    try {
        const nomes = new Set(carros.map(nomeVeiculoManutencao));
        const todos = carregarManutencoes();
        const validos = todos.filter(registro => nomes.has(registro.veiculo));

        if (validos.length !== todos.length) {
            salvarManutencoes(validos);
        }
    } catch (erro) {
        console.warn("Não foi possível limpar as manutenções de veículos excluídos.", erro);
    }
}

// Formatar valores em reais
function formatarMoedaManutencao(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

// Formatar data
function formatarDataManutencao(data) {
    if (!data) return "-";

    const partes = data.split("-");
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

// Data atual no formato YYYY-MM-DD
function obterDataAtualManutencao() {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

// Evitar inserção de HTML digitado pelo usuário
function escaparTextoManutencao(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

// Buscar veículos cadastrados: a mesma lista usada nas telas "Veículos" e "Início"
// (cadastroDeVeículos.js), que já inclui os veículos cadastrados pelo usuário.
function obterVeiculosManutencao() {
    return typeof carros !== "undefined" ? carros : [];
}

// Obter nome do veículo
function nomeVeiculoManutencao(veiculo) {
    if (veiculo.nome) return veiculo.nome;

    if (veiculo.marca && veiculo.modelo) {
        return `${veiculo.marca} ${veiculo.modelo}`;
    }

    return veiculo.modelo ||
        veiculo.nomeVeiculo ||
        veiculo.placa ||
        "Veículo sem nome";
}

// Buscar a maior quilometragem conhecida do veículo.
// Com "aPartirDe", só valem leituras dessa data em diante: uma leitura anterior
// ao serviço não diz nada sobre o quanto o carro rodou depois dele.
function quilometragemVeiculoManutencao(nome, aPartirDe) {
    const veiculo = obterVeiculosManutencao().find(item =>
        nomeVeiculoManutencao(item) === nome
    );

    const naData = data => !aPartirDe || (data && data >= aPartirDe);

    const kms = [];

    if (veiculo) {
        const km = veiculo.quilometragem ??
            veiculo.kilometragem ??
            veiculo.kmAtual ??
            veiculo.odometro;

        if (km !== undefined && km !== "") kms.push(Number(km));

        // Odômetro dos abastecimentos (abastecimentos.js)
        if (veiculo.id !== undefined && typeof registrosAbastecimento !== "undefined") {
            (registrosAbastecimento[veiculo.id] || [])
                .filter(registro => naData(registro.data))
                .forEach(registro => kms.push(Number(registro.km)));
        }
    }

    // Odômetro das próprias manutenções
    carregarManutencoes()
        .filter(registro => registro.veiculo === nome && naData(registro.data))
        .forEach(registro => kms.push(Number(registro.km)));

    const validos = kms.filter(Number.isFinite);

    return validos.length ? Math.max(...validos) : null;
}

// Limites do odômetro para uma manutenção do veículo em determinada data:
// não pode ser menor que o da manutenção anterior nem maior que o da posterior
function limitesOdometroManutencao(veiculo, data) {
    const registros = carregarManutencoes().filter(
        registro => registro.veiculo === veiculo
    );

    const anteriores = registros
        .filter(registro => registro.data <= data)
        .map(registro => Number(registro.km));

    const posteriores = registros
        .filter(registro => registro.data > data)
        .map(registro => Number(registro.km));

    return {
        minimo: anteriores.length ? Math.max(...anteriores) : 0,
        maximo: posteriores.length ? Math.min(...posteriores) : null
    };
}

// Verificar situação do prazo
function statusManutencao(registro) {
    if (!registro.proximaData && !registro.proximaKm) {
        return {
            texto: "Sem prazo",
            classe: "status-sem-prazo"
        };
    }

    const hoje = obterDataAtualManutencao();
    const kmAtual = quilometragemVeiculoManutencao(registro.veiculo, registro.data);

    let atrasada = false;
    let proxima = false;

    if (registro.proximaData) {
        if (registro.proximaData < hoje) {
            atrasada = true;
        } else {
            const dias = Math.ceil(
                (new Date(registro.proximaData + "T00:00:00") -
                new Date(hoje + "T00:00:00")) / 86400000
            );

            if (dias <= 30) proxima = true;
        }
    }

    if (registro.proximaKm && kmAtual !== null) {
        const diferenca = Number(registro.proximaKm) - kmAtual;

        if (diferenca <= 0) {
            atrasada = true;
        } else if (diferenca <= 500) {
            proxima = true;
        }
    }

    if (atrasada) {
        return {
            texto: "Atrasada",
            classe: "status-atrasada"
        };
    }

    if (proxima) {
        return {
            texto: "Próxima",
            classe: "status-proxima"
        };
    }

    return {
        texto: "Em dia",
        classe: "status-em-dia"
    };
}


// ======================================
// TELA: LISTA DE MANUTENÇÕES
// ======================================

function mostrarManutencoes(event) {
    if (event) {
        event.preventDefault();
    }

    const conteudo = document.getElementById("conteudo");
    if (!conteudo) return;

    limparManutencoesOrfas();

    const registros = carregarManutencoes();

    const hoje = obterDataAtualManutencao();
    const mesAtual = hoje.substring(0, 7);

    const totalGasto = registros.reduce(
        (total, item) => total + Number(item.valor || 0), 0
    );

    const registrosMes = registros.filter(
        item => item.data && item.data.startsWith(mesAtual)
    ).length;

    const atrasadas = registros.filter(
        item => statusManutencao(item).texto === "Atrasada"
    ).length;

    conteudo.innerHTML = `
        <div class="pagina-cabecalho">

            <div>
                <h1>Manutenções</h1>

                <p>Serviços realizados e próximos prazos</p>
            </div>

            <button class="botao-principal" onclick="mostrarNovaManutencao()">
                + Nova manutenção
            </button>

        </div>

        <section class="cards resumo-manutencoes">
            <div class="card">
                <p class="card-title">Total gasto</p>
                <p class="card-value">${formatarMoedaManutencao(totalGasto)}</p>
            </div>

            <div class="card">
                <p class="card-title">Registros no mês</p>
                <p class="card-value">${registrosMes}</p>
            </div>

            <div class="card">
                <p class="card-title">Prazos atrasados</p>
                <p class="card-value">${atrasadas}</p>
            </div>
        </section>

        <section class="historico-manutencoes">
            <h2>Histórico de manutenções</h2>

            <div class="tabela-container">
                <table class="tabela-manutencoes">
                    <thead>
                        <tr>
                            <th>Data</th>
                            <th>Veículo</th>
                            <th>Serviço</th>
                            <th>Quilometragem</th>
                            <th>Valor</th>
                            <th>Próximo prazo</th>
                            <th>Status</th>
                            <th>Ação</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${registros.length === 0 ? `
                            <tr>
                                <td colspan="8" class="sem-registros">
                                    Nenhuma manutenção cadastrada.
                                </td>
                            </tr>
                        ` : registros.slice().reverse().map(registro => {
                            const status = statusManutencao(registro);

                            const prazoData = registro.proximaData
                                ? formatarDataManutencao(registro.proximaData)
                                : "";

                            const prazoKm = registro.proximaKm
                                ? Number(registro.proximaKm).toLocaleString("pt-BR") + " km"
                                : "";

                            const prazo = [prazoData, prazoKm]
                                .filter(Boolean).join(" / ") || "-";

                            return `
                                <tr>
                                    <td>${formatarDataManutencao(registro.data)}</td>
                                    <td>${escaparTextoManutencao(registro.veiculo)}</td>
                                    <td>${escaparTextoManutencao(registro.servico)}</td>
                                    <td>${Number(registro.km).toLocaleString("pt-BR")} km</td>
                                    <td>${formatarMoedaManutencao(registro.valor)}</td>
                                    <td>${prazo}</td>
                                    <td>
                                        <span class="status-manutencao ${status.classe}">
                                            ${status.texto}
                                        </span>
                                    </td>
                                    <td>
                                        <button class="botao-excluir-manutencao"
                                            onclick="excluirManutencao('${registro.id}')">
                                            Excluir
                                        </button>
                                    </td>
                                </tr>
                            `;
                        }).join("")}
                    </tbody>
                </table>
            </div>
        </section>
    `;
}


// ======================================
// TELA: NOVA MANUTENÇÃO (FORMULÁRIO)
// ======================================

function mostrarNovaManutencao() {
    const conteudo = document.getElementById("conteudo");
    if (!conteudo) return;

    const veiculos = obterVeiculosManutencao();
    const hoje = obterDataAtualManutencao();

    const opcoesVeiculos = veiculos.map(veiculo => {
        const nome = nomeVeiculoManutencao(veiculo);

        return `
            <option value="${escaparTextoManutencao(nome)}">
                ${escaparTextoManutencao(nome)}
            </option>
        `;
    }).join("");

    conteudo.innerHTML = `
        <div class="pagina-cabecalho">

            <div>
                <h1>Nova manutenção</h1>

                <p>Registre um serviço realizado no veículo</p>
            </div>

            <button class="botao-secundario" onclick="mostrarManutencoes()">
                Voltar
            </button>

        </div>

        <section class="formulario formulario-manutencoes">

            ${veiculos.length === 0 ? `
                <p class="aviso-veiculos">
                    Cadastre um veículo antes de registrar uma manutenção.
                </p>
            ` : ""}

            <form id="formManutencao" onsubmit="cadastrarManutencao(event)">

                <div class="campo-linha">
                    <div class="campo">
                        <label for="manutencaoVeiculo">Veículo</label>
                        <select id="manutencaoVeiculo" required
                            onchange="atualizarDicaOdometroManutencao()">
                            <option value="">Selecione um veículo</option>
                            ${opcoesVeiculos}
                        </select>
                    </div>

                    <div class="campo">
                        <label for="manutencaoData">Data</label>
                        <input type="date" id="manutencaoData"
                            value="${hoje}" required
                            onchange="atualizarDicaOdometroManutencao()">
                    </div>
                </div>

                <div class="campo-linha">
                    <div class="campo">
                        <label for="manutencaoServico">Serviço realizado</label>
                        <input type="text" id="manutencaoServico"
                            placeholder="Ex.: Troca de óleo" required>
                    </div>

                    <div class="campo">
                        <label for="manutencaoKm">Quilometragem atual</label>
                        <input type="number" id="manutencaoKm"
                            min="0" placeholder="Ex.: 25000" required>
                        <small id="manutencaoKmDica" class="dica-campo"></small>
                    </div>

                    <div class="campo">
                        <label for="manutencaoValor">Valor (R$)</label>
                        <input type="number" id="manutencaoValor"
                            min="0" step="0.01" placeholder="0,00" required>
                    </div>
                </div>

                <div class="prazo-manutencao">
                    <h3>Próxima manutenção</h3>
                    <p>Preencha a data, a quilometragem ou os dois campos.</p>

                    <div class="campo-linha">
                        <div class="campo">
                            <label for="manutencaoProximaData">Data prevista</label>
                            <input type="date" id="manutencaoProximaData">
                        </div>

                        <div class="campo">
                            <label for="manutencaoProximaKm">Quilometragem prevista</label>
                            <input type="number" id="manutencaoProximaKm"
                                min="0" placeholder="Ex.: 30000">
                        </div>
                    </div>
                </div>

                <button type="submit" class="botao-principal"
                    ${veiculos.length === 0 ? "disabled" : ""}>
                    Cadastrar manutenção
                </button>
            </form>
        </section>
    `;
}


// ======================================
// AÇÕES
// ======================================

// Mostra abaixo do campo o menor odômetro aceito para o veículo e a data escolhidos
function atualizarDicaOdometroManutencao() {
    const dica = document.getElementById("manutencaoKmDica");

    const veiculo = document.getElementById("manutencaoVeiculo").value;
    const data = document.getElementById("manutencaoData").value;

    if (!dica) return;

    if (!veiculo || !data) {
        dica.textContent = "";
        return;
    }

    const { minimo, maximo } = limitesOdometroManutencao(veiculo, data);

    let texto = minimo > 0
        ? "Informe " + minimo.toLocaleString("pt-BR") + " km ou mais"
        : "Primeira manutenção deste veículo";

    if (maximo !== null) {
        texto += ", até " + maximo.toLocaleString("pt-BR") + " km";
    }

    dica.textContent = texto + ".";
}

// Cadastrar manutenção
function cadastrarManutencao(event) {
    event.preventDefault();

    const veiculo = document.getElementById("manutencaoVeiculo").value;
    const data = document.getElementById("manutencaoData").value;
    const servico = document.getElementById("manutencaoServico").value.trim();
    const km = document.getElementById("manutencaoKm").value;
    const valor = document.getElementById("manutencaoValor").value;
    const proximaData = document.getElementById("manutencaoProximaData").value;
    const proximaKm = document.getElementById("manutencaoProximaKm").value;

    if (!veiculo || !data || !servico || km === "" || valor === "") {
        alert("Preencha os campos obrigatórios.");
        return;
    }

    if (Number(valor) < 0 || Number(km) < 0) {
        alert("Informe valores válidos.");
        return;
    }

    // O odômetro precisa ficar entre a manutenção anterior e a posterior
    const { minimo, maximo } = limitesOdometroManutencao(veiculo, data);

    if (Number(km) < minimo) {
        alert(
            "A quilometragem (" + Number(km).toLocaleString("pt-BR") + " km) é menor que a da " +
            "manutenção anterior (" + minimo.toLocaleString("pt-BR") + " km)."
        );
        return;
    }

    if (maximo !== null && Number(km) > maximo) {
        alert(
            "A quilometragem (" + Number(km).toLocaleString("pt-BR") + " km) é maior que a de uma " +
            "manutenção posterior (" + maximo.toLocaleString("pt-BR") + " km). " +
            "Confira a data e a quilometragem."
        );
        return;
    }

    const registros = carregarManutencoes();

    const novoRegistro = {
        id: String(Date.now()),
        veiculo,
        data,
        servico,
        km: Number(km),
        valor: Number(valor),
        proximaData,
        proximaKm: proximaKm ? Number(proximaKm) : ""
    };

    registros.push(novoRegistro);
    salvarManutencoes(registros);

    alert("Manutenção cadastrada com sucesso!");

    mostrarManutencoes();
}

// Excluir manutenção
function excluirManutencao(id) {
    if (!confirm("Deseja realmente excluir esta manutenção?")) return;

    const registros = carregarManutencoes().filter(
        registro => registro.id !== id
    );

    salvarManutencoes(registros);
    mostrarManutencoes();
}


// ======================================
// RESUMO PARA A TELA DE INÍCIO
// ======================================

// Para cada veículo e serviço vale só o registro mais recente.
// Assim, uma troca de óleo antiga não aparece como atrasada depois que o serviço foi refeito.
function manutencoesComPrazo() {
    const ultimas = new Map();

    carregarManutencoes().forEach(registro => {
        const chave = registro.veiculo + "|" + String(registro.servico).trim().toLowerCase();
        const atual = ultimas.get(chave);

        if (!atual ||
            registro.data > atual.data ||
            (registro.data === atual.data && registro.id > atual.id)) {
            ultimas.set(chave, registro);
        }
    });

    const ordemStatus = { "Atrasada": 0, "Próxima": 1, "Em dia": 2 };

    return [...ultimas.values()]
        .filter(registro => registro.proximaData || registro.proximaKm)
        .map(registro => ({ registro, status: statusManutencao(registro) }))
        .sort((a, b) =>
            ordemStatus[a.status.texto] - ordemStatus[b.status.texto] ||
            (a.registro.proximaData || "9999-12-31").localeCompare(b.registro.proximaData || "9999-12-31")
        );
}

// Conteúdo do quadro "Próximas Manutenções" da tela de Início
function resumoProximasManutencoes() {
    limparManutencoesOrfas();

    const itens = manutencoesComPrazo().slice(0, 5);

    if (itens.length === 0) {
        return `
            <p>
                Nenhuma manutenção com prazo cadastrada.
            </p>

            <a href="#" class="link-ver-todos" onclick="mostrarManutencoes(event)">
                Cadastrar manutenção
            </a>
        `;
    }

    return `
        <ul class="resumo-manutencao-lista">

            ${itens.map(({ registro, status }) => {
                const prazo = [
                    registro.proximaData ? formatarDataManutencao(registro.proximaData) : "",
                    registro.proximaKm ? Number(registro.proximaKm).toLocaleString("pt-BR") + " km" : ""
                ].filter(Boolean).join(" / ");

                return `
                    <li>
                        <div class="resumo-manutencao-info">
                            <strong>${escaparTextoManutencao(registro.servico)}</strong>
                            <small>${escaparTextoManutencao(registro.veiculo)}, prazo ${prazo}</small>
                        </div>

                        <span class="status-manutencao ${status.classe}">
                            ${status.texto}
                        </span>
                    </li>
                `;
            }).join("")}

        </ul>

        <a href="#" class="link-ver-todos" onclick="mostrarManutencoes(event)">
            Ver todas as manutenções
        </a>
    `;
}
