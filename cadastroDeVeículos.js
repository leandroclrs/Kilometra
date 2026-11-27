const carros = [

    {
        id: 1,
        marca: "Fiat",
        modelo: "Uno Mille 1.0",
        ano: 2010,
        consumoMedioKmPorLitro: 12.0
    },

    {
        id: 2,
        marca: "Volkswagen",
        modelo: "Gol G4 1.0",
        ano: 2013,
        consumoMedioKmPorLitro: 11.5
    },

    {
        id: 3,
        marca: "Chevrolet",
        modelo: "Onix 1.0",
        ano: 2019,
        consumoMedioKmPorLitro: 13.9
    },

];

/* ============================= */
/* VEÍCULOS CADASTRADOS PELO USUÁRIO */
/* ============================= */

const CHAVE_VEICULOS_CADASTRADOS = "kilometra_veiculos_cadastrados";

const CHAVE_ULTIMO_ID = "kilometra_ultimo_id";


function lerVeiculosCadastrados() {

    try {

        const lista = JSON.parse(
            localStorage.getItem(CHAVE_VEICULOS_CADASTRADOS) || "[]"
        );

        return Array.isArray(lista)
            ? lista.filter(v => v && v.id && v.marca && v.modelo)
            : [];

    } catch (erro) {

        return [];
    }
}


// Veículos padrão (os 3 do início do arquivo) que o usuário já excluiu
const CHAVE_PADROES_EXCLUIDOS = "kilometra_padroes_excluidos";

const ID_MAXIMO_PADRAO = carros.reduce((maior, carro) => Math.max(maior, carro.id), 0);


function lerPadroesExcluidos() {

    try {

        const lista = JSON.parse(
            localStorage.getItem(CHAVE_PADROES_EXCLUIDOS) || "[]"
        );

        return Array.isArray(lista) ? lista.map(String) : [];

    } catch (erro) {

        return [];
    }
}


// Tira da lista os veículos padrão já excluídos
lerPadroesExcluidos().forEach(id => {

    const indice = carros.findIndex(carro => String(carro.id) === id);

    if (indice !== -1) {
        carros.splice(indice, 1);
    }
});


// Os veículos salvos voltam para a lista ao abrir a página
lerVeiculosCadastrados().forEach(veiculo => carros.push(veiculo));


/* ============================= */
/* INÍCIO - VEÍCULO SELECIONADO */
/* ============================= */

const CHAVE_VEICULO_INICIO = "kilometra_veiculo_inicio";

let veiculoInicioId = null;


// Veículo escolhido na lista suspensa (o primeiro, se ainda não houver escolha)
function veiculoSelecionadoInicio() {

    if (!carros.length) {
        return null;
    }

    let id = veiculoInicioId;

    if (id === null) {

        try {
            id = localStorage.getItem(CHAVE_VEICULO_INICIO);
        } catch (erro) {
            id = null;
        }
    }

    return carros.find(carro => String(carro.id) === String(id)) || carros[0];
}


function selecionarVeiculoInicio(valor) {

    veiculoInicioId = valor;

    try {
        localStorage.setItem(CHAVE_VEICULO_INICIO, valor);
    } catch (erro) {
        // sem localStorage a escolha vale apenas até recarregar a página
    }

    mostrarInicio();
}


// Consumo, gastos e autonomia do veículo, calculados a partir dos registros
function resumoDoVeiculo(carro) {

    const todos = (typeof registrosAbastecimento !== "undefined" && registrosAbastecimento[carro.id]) || [];

    const registros = [...todos].sort(
        (a, b) => a.data.localeCompare(b.data) || a.km - b.km
    );

    // Consumo: distância entre abastecimentos / litros abastecidos (tanque cheio)
    let distancia = 0;
    let litros = 0;

    for (let i = 1; i < registros.length; i++) {

        const trecho = registros[i].km - registros[i - 1].km;

        if (trecho > 0 && registros[i].litros > 0) {
            distancia += trecho;
            litros += registros[i].litros;
        }
    }

    const consumoCalculado = litros > 0;

    const consumo = consumoCalculado
        ? distancia / litros
        : (carro.consumoMedioKmPorLitro || null);

    const gastoCombustivel = registros.reduce(
        (soma, reg) => soma + reg.litros * reg.precoLitro, 0
    );

    // Manutenções cadastradas para este veículo (manutencoes.js)
    let gastoManutencao = 0;

    try {

        if (typeof carregarManutencoes === "function") {

            const nome = typeof nomeVeiculoManutencao === "function"
                ? nomeVeiculoManutencao(carro)
                : `${carro.marca} ${carro.modelo}`;

            gastoManutencao = carregarManutencoes()
                .filter(m => m.veiculo === nome)
                .reduce((soma, m) => soma + Number(m.valor || 0), 0);
        }

    } catch (erro) {
        gastoManutencao = 0;
    }

    // Autonomia estimada: consumo x maior abastecimento (aproxima o tanque cheio)
    const maiorAbastecimento = registros.length
        ? Math.max(...registros.map(reg => reg.litros))
        : 0;

    const autonomia = consumo && maiorAbastecimento
        ? consumo * maiorAbastecimento
        : null;

    return {
        consumo: consumo,
        consumoCalculado: consumoCalculado,
        gasto: gastoCombustivel + gastoManutencao,
        autonomia: autonomia
    };
}


function cardsInicio() {

    const carro = veiculoSelecionadoInicio();

    const resumo = carro ? resumoDoVeiculo(carro) : null;

    const consumo = resumo && resumo.consumo
        ? resumo.consumo.toFixed(1).replace(".", ",") + " km/L"
        : "-";

    const gastos = resumo
        ? resumo.gasto.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
        : "-";

    const autonomia = resumo && resumo.autonomia
        ? Math.round(resumo.autonomia).toLocaleString("pt-BR") + " km"
        : "-";

    return `

        <section class="cards">

            <div class="card">

                <label class="card-title" for="veiculo-selecionado">
                    Veículo
                </label>

                <select
                    id="veiculo-selecionado"
                    class="card-select"
                    onchange="selecionarVeiculoInicio(this.value)"
                    ${carro ? "" : "disabled"}
                >

                    ${carro ? carros.map(c => `

                        <option value="${c.id}" ${c.id === carro.id ? "selected" : ""}>
                            ${c.marca} ${c.modelo}
                        </option>

                    `).join("") : "<option>Nenhum veículo cadastrado</option>"}

                </select>

            </div>


            <div class="card">

                <p class="card-title">
                    Consumo médio
                </p>

                <p class="card-value">
                    ${consumo}
                </p>

                <p class="card-nota">
                    ${resumo && resumo.consumoCalculado
                        ? "Calculado pelos abastecimentos"
                        : "Valor informado no cadastro"}
                </p>

            </div>


            <div class="card">

                <p class="card-title">
                    Gastos
                </p>

                <p class="card-value">
                    ${gastos}
                </p>

                <p class="card-nota">
                    Combustível e manutenções
                </p>

            </div>


            <div class="card">

                <p class="card-title">
                    Autonomia
                </p>

                <p class="card-value">
                    ${autonomia}
                </p>

                <p class="card-nota">
                    Estimada pelo maior abastecimento
                </p>

            </div>

        </section>

    `;
}


function mostrarInicio(event) {

    if (event) {
        event.preventDefault();
    }

    const conteudo = document.getElementById("conteudo");

    conteudo.innerHTML = `

        <h1>Visão geral</h1>

        ${cardsInicio()}


        <section class="dashboard">

            <div class="panel">

                <h2>
                    Próximas Manutenções
                </h2>

                ${typeof resumoProximasManutencoes === "function"
                    ? resumoProximasManutencoes()
                    : "<p>Nenhuma manutenção com prazo cadastrada.</p>"}

            </div>


            <div class="panel">

                <h2>
                    Últimos Abastecimentos
                </h2>

                ${resumoUltimosAbastecimentos()}

            </div>

        </section>

    `;
}


/* ============================= */
/* VEÍCULOS */
/* ============================= */

function mostrarVeiculos(event) {

    if (event) {
        event.preventDefault();
    }

    const conteudo = document.getElementById("conteudo");


    conteudo.innerHTML = `

        <div class="pagina-cabecalho">

            <div>

                <h1>
                    Meus veículos
                </h1>

                <p>
                    Veículos cadastrados no Kilometra
                </p>

            </div>


            <button
                class="botao-principal"
                onclick="mostrarCadastro()"
            >
                + Cadastrar veículo
            </button>

        </div>


        <section class="lista-veiculos">

            ${carros.map(carro => `

                <div class="veiculo">

                    <div class="veiculo-info">

                        <h2>
                            ${carro.marca} ${carro.modelo}
                        </h2>

                        <p>
                            Ano: ${carro.ano}
                        </p>

                    </div>


                    <div class="veiculo-direita">

                        <div class="veiculo-consumo">

                            <span>
                                Consumo médio
                            </span>

                            <strong>
                                ${carro.consumoMedioKmPorLitro ? carro.consumoMedioKmPorLitro + " km/L" : "-"}
                            </strong>

                        </div>


                        <button
                            class="botao-excluir"
                            onclick="excluirVeiculo(${carro.id})"
                        >
                            Excluir
                        </button>

                    </div>

                </div>

            `).join("")}

        </section>

    `;
}


/* ============================= */
/* CADASTRO */
/* ============================= */

function mostrarCadastro() {

    const conteudo = document.getElementById("conteudo");

    conteudo.innerHTML = `

        <div class="pagina-cabecalho">

            <div>

                <h1>
                    Cadastrar veículo
                </h1>

                <p>
                    Adicione um novo veículo
                </p>

            </div>


            <button
                class="botao-secundario"
                onclick="mostrarVeiculos()"
            >
                Voltar
            </button>

        </div>


        <section class="formulario">

            <form onsubmit="cadastrarVeiculo(event)">

                <div class="campo">

                    <label for="veiculo-marca">
                        Marca
                    </label>

                    <input
                        type="text"
                        id="veiculo-marca"
                        maxlength="30"
                        placeholder="Ex.: Fiat"
                        required
                    >

                </div>


                <div class="campo">

                    <label for="veiculo-modelo">
                        Modelo
                    </label>

                    <input
                        type="text"
                        id="veiculo-modelo"
                        maxlength="40"
                        placeholder="Ex.: Argo 1.0"
                        required
                    >

                </div>


                <div class="campo">

                    <label for="veiculo-ano">
                        Ano
                    </label>

                    <input
                        type="number"
                        id="veiculo-ano"
                        min="1900"
                        max="${new Date().getFullYear() + 1}"
                        placeholder="Ex.: 2020"
                        required
                    >

                </div>


                <button type="submit" class="botao-principal">
                    Cadastrar veículo
                </button>

            </form>

        </section>

    `;
}


/* ============================= */
/* CADASTRAR VEÍCULO */
/* ============================= */

function cadastrarVeiculo(event) {

    if (event) {
        event.preventDefault();
    }

    const marca = document.getElementById("veiculo-marca").value.trim();
    const modelo = document.getElementById("veiculo-modelo").value.trim();
    const ano = parseInt(document.getElementById("veiculo-ano").value, 10);

    const anoMaximo = new Date().getFullYear() + 1;


    if (!marca || !modelo || !ano) {

        alert("Preencha todos os campos.");

        return;
    }


    if (/[<>]/.test(marca + modelo)) {

        alert("Marca e modelo não podem conter os caracteres < ou >.");

        return;
    }


    if (ano < 1900 || ano > anoMaximo) {

        alert("Informe um ano entre 1900 e " + anoMaximo + ".");

        return;
    }


    const repetido = carros.some(carro =>
        carro.marca.toLowerCase() === marca.toLowerCase() &&
        carro.modelo.toLowerCase() === modelo.toLowerCase() &&
        Number(carro.ano) === ano
    );

    if (repetido) {

        alert("Este veículo já está cadastrado.");

        return;
    }


    // O último ID usado fica salvo para nunca reaproveitar o ID de um veículo excluído
    let ultimoId = 0;

    try {
        ultimoId = Number(localStorage.getItem(CHAVE_ULTIMO_ID)) || 0;
    } catch (erro) {
        ultimoId = 0;
    }

    const novoId = Math.max(ultimoId, ID_MAXIMO_PADRAO, ...carros.map(carro => Number(carro.id))) + 1;

    try {
        localStorage.setItem(CHAVE_ULTIMO_ID, String(novoId));
    } catch (erro) {
        // ignora
    }


    const novoVeiculo = {

        id: novoId,

        marca: marca,

        modelo: modelo,

        ano: ano,

        consumoMedioKmPorLitro: null

    };


    carros.push(novoVeiculo);

    try {

        localStorage.setItem(
            CHAVE_VEICULOS_CADASTRADOS,
            JSON.stringify([...lerVeiculosCadastrados(), novoVeiculo])
        );

    } catch (erro) {

        console.warn("Não foi possível salvar o veículo no navegador.", erro);
    }


    alert("Veículo cadastrado com sucesso!");


    mostrarVeiculos();

}


/* ============================= */
/* EXCLUIR VEÍCULO */
/* ============================= */

function excluirVeiculo(id) {

    const carro = carros.find(c => String(c.id) === String(id));

    if (!carro) {
        return;
    }

    if (!confirm(`Excluir ${carro.marca} ${carro.modelo}?\nEssa ação não pode ser desfeita.`)) {
        return;
    }

    // Remove da lista em memória
    carros.splice(carros.indexOf(carro), 1);

    // Remove do localStorage
    try {

        if (Number(id) <= ID_MAXIMO_PADRAO) {

            // Veículo padrão: guarda o ID para ele não voltar ao recarregar
            localStorage.setItem(
                CHAVE_PADROES_EXCLUIDOS,
                JSON.stringify([...new Set([...lerPadroesExcluidos(), String(id)])])
            );

        } else {

            localStorage.setItem(
                CHAVE_VEICULOS_CADASTRADOS,
                JSON.stringify(
                    lerVeiculosCadastrados().filter(v => String(v.id) !== String(id))
                )
            );
        }

    } catch (erro) {

        console.warn("Não foi possível atualizar os veículos salvos.", erro);
    }

    // Remove as manutenções do veículo excluído (manutencoes.js)
    if (typeof limparManutencoesOrfas === "function") {
        limparManutencoesOrfas();
    }

    // Se era o veículo selecionado na tela inicial, limpa a escolha
    if (String(veiculoInicioId) === String(id)) {
        veiculoInicioId = null;
    }

    try {

        if (localStorage.getItem(CHAVE_VEICULO_INICIO) === String(id)) {
            localStorage.removeItem(CHAVE_VEICULO_INICIO);
        }

    } catch (erro) {
        // ignora
    }

    mostrarVeiculos();
}
