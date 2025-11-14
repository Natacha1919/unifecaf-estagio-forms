document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('attendanceForm');
    const tableBody = document.querySelector('#attendance-table tbody');
    const addRowBtn = document.getElementById('addRowBtn');
    const formStatus = document.getElementById('form-status');
    const submitBtn = document.getElementById('submitBtn');

    // ** CONFIGURAÇÃO **
    // Substitua pelo URL de implantação do seu Google Apps Script como Web App
    const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbyNJBrMKWVQVdQB3Bi2wSz2lixIZfY74KEnw7S9WrEBWlFJjcc6Jx9fWX_Wfg6Q08_72g/exec'; 

  // ----------------------------------------------------
    // I. Lógica da Tabela Dinâmica
    // ----------------------------------------------------

    let rowCounter = 0;

    /**
     * Remove a linha da tabela quando o botão de exclusão é clicado.
     * @param {Event} e - O evento de clique.
     */
    function deleteRow(e) {
        // Encontra o elemento <tr> mais próximo do botão clicado
        const row = e.target.closest('tr');
        if (row) {
            row.remove();
            updateTableState(); // Verifica se precisa de uma nova linha após a remoção
        }
    }

    /**
     * Adiciona uma nova linha para registro de frequência na tabela.
     */
    function addAttendanceRow() {
        const tr = document.createElement('tr');
        tr.setAttribute('data-row-id', rowCounter);
        
        tr.innerHTML = `
            <td><input type="date" name="attendanceDate_${rowCounter}" required aria-label="Data de Frequência" value="${new Date().toISOString().slice(0, 10)}"></td>
            <td><input type="time" name="entryTime_${rowCounter}" required aria-label="Horário de Entrada"></td>
            <td><input type="time" name="exitTime_${rowCounter}" required aria-label="Horário de Saída"></td>
            <td>
                <input type="text" name="studentSignature_${rowCounter}" required aria-label="Assinatura Digital do Aluno" placeholder="Nome Completo">
            </td>
            <td>
                <button type="button" class="delete-btn" aria-label="Remover linha de frequência">
                    &times; </button>
            </td>
        `;

        // Adiciona o event listener para o novo botão de exclusão
        const deleteBtn = tr.querySelector('.delete-btn');
        deleteBtn.addEventListener('click', deleteRow);

        tableBody.appendChild(tr);
        rowCounter++;
    }
    
    /**
     * Garante que pelo menos uma linha esteja sempre visível e funcional.
     */
    function updateTableState() {
        if (tableBody.children.length === 0) {
            addAttendanceRow(); 
        }
    }


    // Inicializa a tabela com uma linha e configura o botão de adicionar
    updateTableState(); 
    addRowBtn.addEventListener('click', addAttendanceRow);


    // ----------------------------------------------------
    // II. Validação e Envio
    // ----------------------------------------------------

    /**
     * Validação robusta de todos os campos do formulário antes do envio.
     * Inclui a correção da lógica de comparação de horas.
     * @returns {boolean} - true se o formulário for válido, false caso contrário.
     */
    function validateForm() {
        let isValid = form.checkValidity();

        // Validação customizada para a tabela: garantir que a Hora de Saída seja posterior à Hora de Entrada.
        const rows = tableBody.querySelectorAll('tr');
        rows.forEach(row => {
            const rowId = row.getAttribute('data-row-id');
            const entryTimeInput = row.querySelector(`input[name="entryTime_${rowId}"]`);
            const exitTimeInput = row.querySelector(`input[name="exitTime_${rowId}"]`);
            
            // Limpa a validação customizada anterior antes de reavaliar
            if (exitTimeInput) {
                exitTimeInput.setCustomValidity(''); 
            }

            if (entryTimeInput && exitTimeInput && entryTimeInput.value && exitTimeInput.value) {
                
                // CORREÇÃO: Cria objetos Date falsos para comparação numérica precisa
                // Usa uma data base arbitrária ('2000/01/01') para comparar apenas o tempo
                const entryTime = new Date('2000/01/01 ' + entryTimeInput.value);
                const exitTime = new Date('2000/01/01 ' + exitTimeInput.value);
                
                // Compara os timestamps numéricos
                if (exitTime.getTime() <= entryTime.getTime()) {
                    exitTimeInput.setCustomValidity('A hora de saída deve ser posterior à hora de entrada.');
                    isValid = false;
                }
            }
        });

        // Garante que a validação nativa do navegador seja verificada após as customizadas
        if (!form.checkValidity()) {
             isValid = false;
        }

        return isValid;
    }

    /**
     * Exibe uma mensagem de status (sucesso/erro) para o usuário.
     * @param {string} message - A mensagem a ser exibida.
     * @param {string} type - 'success' ou 'error'.
     */
    function showStatus(message, type) {
        formStatus.textContent = message;
        formStatus.className = `form-status ${type}`;
        formStatus.classList.remove('hidden');
        formStatus.focus(); 
        setTimeout(() => formStatus.classList.add('hidden'), 8000); 
    }

    /**
     * Converte os dados do formulário (incluindo a tabela) em um objeto JSON.
     * @returns {Object} Dados serializados.
     */
    function serializeFormData() {
        const formData = new FormData(form);
        const data = {};
        
        // Coleta todos os campos estáticos
        formData.forEach((value, key) => {
            data[key] = value;
        });

        // Coleta os dados da tabela dinâmica de forma estruturada
        const attendanceRecords = [];
        const rows = tableBody.children;
        const numRows = rows.length;

        // O loop agora deve percorrer o DOM, pois o rowCounter não é mais contíguo após exclusões.
        // O mapeamento é feito pelas chaves criadas dinamicamente com o rowCounter
        for (let i = 0; i < rowCounter; i++) {
            const date = data[`attendanceDate_${i}`];

            // Verifica se a linha existe no formulário antes de serializar
            if (date) { 
                const record = {
                    date: date,
                    entry: data[`entryTime_${i}`],
                    exit: data[`exitTime_${i}`],
                    signature: data[`studentSignature_${i}`],
                };
                
                attendanceRecords.push(record);

                // Remove as chaves individuais após a coleta para limpar o objeto de envio principal
                delete data[`attendanceDate_${i}`];
                delete data[`entryTime_${i}`];
                delete data[`exitTime_${i}`];
                delete data[`studentSignature_${i}`];
            }
        }

        data.attendanceRecords = JSON.stringify(attendanceRecords);
        return data;
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        if (!validateForm()) {
            showStatus('Por favor, corrija os erros nos campos antes de enviar.', 'error');
            return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Enviando...';
        formStatus.classList.add('hidden');

        const dataToSend = serializeFormData();

        try {
            // Envio seguro para o GAS (POST)
            const response = await fetch(WEB_APP_URL, {
                method: 'POST',
                mode: 'no-cors', 
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: new URLSearchParams(dataToSend), 
            });

            showStatus('Formulário enviado com sucesso! Aguarde a confirmação por e-mail (se configurada).', 'success');
            form.reset();
            // Reseta a tabela
            tableBody.innerHTML = '';
            rowCounter = 0;
            updateTableState(); 

        } catch (error) {
            console.error('Erro ao enviar o formulário:', error);
            showStatus('Ocorreu um erro ao conectar-se ao servidor. Tente novamente.', 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Enviar Formulário de Frequência';
        }
    });
});