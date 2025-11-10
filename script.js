// Função para aplicar máscara de moeda brasileira em input
function applyMoneyMask(input) {
    let value = input.value.replace(/\D/g, ''); // Remove tudo que não é dígito
    
    // Se não houver valor, deixa vazio
    if (!value || value === '0') {
        input.value = '';
        return;
    }
    
    value = (parseFloat(value) / 100).toFixed(2); // Divide por 100 para ter centavos
    value = value.replace('.', ','); // Troca ponto por vírgula
    value = value.replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1.'); // Adiciona pontos de milhar
    input.value = 'R$ ' + value;
}

// Função para remover máscara e obter valor numérico
function unmaskMoney(value) {
    if (!value) return 0;
    // Remove R$, pontos e vírgula, depois converte para número
    return parseFloat(value.replace('R$', '').replace(/\./g, '').replace(',', '.').trim()) || 0;
}

// Função para aplicar máscara de porcentagem
function applyPercentMask(input) {
    let value = input.value.replace(/\D/g, ''); // Remove tudo que não é dígito
    
    // Se não houver valor ou for muito pequeno, deixa vazio
    if (!value || parseInt(value) === 0) {
        input.value = '';
        return;
    }
    
    value = (parseFloat(value) / 100).toFixed(2); // Divide por 100 para ter casas decimais
    input.value = value.replace('.', ',') + '%';
}

// Função para remover máscara de porcentagem
function unmaskPercent(value) {
    if (!value || value === '%' || value.trim() === '') return 0;
    return parseFloat(value.replace('%', '').replace(',', '.').trim()) || 0;
}

// Função para formatar valores em moeda brasileira
function formatCurrency(value) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(value);
}

// Função para calcular o número de parcelas usando o Sistema Price
function calculateFinancing(totalValue, downPayment, monthlyPayment, interestRate) {
    // Validações
    const errors = [];

    if (totalValue <= 0) {
        errors.push('O valor total do imóvel deve ser maior que zero.');
    }

    if (downPayment < 0) {
        errors.push('O valor da entrada não pode ser negativo.');
    }

    if (downPayment >= totalValue) {
        errors.push('O valor da entrada deve ser menor que o valor total do imóvel.');
    }

    if (monthlyPayment <= 0) {
        errors.push('O valor da parcela mensal deve ser maior que zero.');
    }

    if (interestRate < 0) {
        errors.push('A taxa de juros não pode ser negativa.');
    }

    if (errors.length > 0) {
        return { success: false, errors };
    }

    // Cálculo do saldo devedor (valor financiado)
    const financedAmount = totalValue - downPayment;

    // Converte a taxa de juros de percentual para decimal
    const monthlyInterestRate = interestRate / 100;

    // Validação: a parcela deve ser maior que os juros do primeiro mês
    const firstMonthInterest = financedAmount * monthlyInterestRate;
    
    if (monthlyPayment <= firstMonthInterest) {
        errors.push(
            `A parcela mensal (${formatCurrency(monthlyPayment)}) deve ser maior que os juros do primeiro mês (${formatCurrency(firstMonthInterest)}). ` +
            `Com essa parcela, você nunca conseguirá quitar o financiamento.`
        );
        return { success: false, errors };
    }

    // Cálculo do número de parcelas usando a fórmula do Sistema Price
    // n = log(PMT / (PMT - SD * i)) / log(1 + i)
    // Onde:
    // n = número de parcelas
    // PMT = valor da parcela mensal
    // SD = saldo devedor (financedAmount)
    // i = taxa de juros mensal (decimal)
    
    let numberOfPayments;
    
    if (monthlyInterestRate === 0) {
        // Se não há juros, é apenas divisão simples
        numberOfPayments = financedAmount / monthlyPayment;
    } else {
        const numerator = Math.log(monthlyPayment / (monthlyPayment - financedAmount * monthlyInterestRate));
        const denominator = Math.log(1 + monthlyInterestRate);
        numberOfPayments = numerator / denominator;
    }

    // Arredonda para cima (sempre precisará de mais uma parcela parcial)
    numberOfPayments = Math.ceil(numberOfPayments);

    // Cálculo do valor total pago
    const totalPayments = numberOfPayments * monthlyPayment;
    const totalPaid = downPayment + totalPayments;
    
    // Cálculo do total de juros
    const totalInterest = totalPaid - totalValue;

    return {
        success: true,
        numberOfPayments: numberOfPayments,
        totalPaid: totalPaid,
        totalInterest: totalInterest,
        downPayment: downPayment,
        financedAmount: financedAmount,
        totalPayments: totalPayments
    };
}

// Event listener para o formulário
document.getElementById('financingForm').addEventListener('submit', function(e) {
    e.preventDefault();

    // Esconde mensagens anteriores
    const errorDiv = document.getElementById('errorMessage');
    errorDiv.classList.add('hidden');

    // Obtém os valores do formulário removendo as máscaras
    const totalValue = unmaskMoney(document.getElementById('totalValue').value);
    const downPayment = unmaskMoney(document.getElementById('downPayment').value);
    const monthlyPayment = unmaskMoney(document.getElementById('monthlyPayment').value);
    const interestRate = unmaskPercent(document.getElementById('interestRate').value);

    // Realiza o cálculo
    const result = calculateFinancing(totalValue, downPayment, monthlyPayment, interestRate);

    if (!result.success) {
        // Mostra os erros
        errorDiv.innerHTML = '<strong class="font-bold">⚠️ Erro(s) encontrado(s):</strong><ul class="list-disc list-inside mt-2 space-y-1">' + 
            result.errors.map(error => `<li>${error}</li>`).join('') + 
            '</ul>';
        errorDiv.classList.remove('hidden');
        
        // Scroll suave até o erro
        errorDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
    }

    // Armazena os resultados globalmente para o PDF
    window.calculationResults = {
        totalValue,
        downPayment,
        monthlyPayment,
        interestRate,
        ...result
    };

    // Fade out do formulário
    const formSection = document.getElementById('formSection');
    const resultsSection = document.getElementById('results');
    
    formSection.style.opacity = '0';
    
    setTimeout(() => {
        formSection.classList.add('hidden');
        resultsSection.classList.remove('hidden');
        
        // Mostra os resultados
        displayResults(result, totalValue, monthlyPayment);
        
        // Reinicializa os ícones do Lucide para os novos botões
        lucide.createIcons();
        
        // Fade in dos resultados
        setTimeout(() => {
            resultsSection.style.opacity = '1';
            resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
    }, 500);
});

// Função para exibir os resultados
function displayResults(result, totalValue, monthlyPayment) {
    const years = Math.floor(result.numberOfPayments / 12);
    const months = result.numberOfPayments % 12;
    let yearsMonthsText = '';
    if (years > 0) {
        yearsMonthsText = `${years} ${years === 1 ? 'ano' : 'anos'}`;
        if (months > 0) {
            yearsMonthsText += ` e ${months} ${months === 1 ? 'mês' : 'meses'}`;
        }
    } else {
        yearsMonthsText = `${months} ${months === 1 ? 'mês' : 'meses'}`;
    }
    
    document.getElementById('numberOfPayments').textContent = 
        `${result.numberOfPayments} meses`;
    
    document.getElementById('yearsMonths').textContent = yearsMonthsText;
    
    document.getElementById('totalReceived').textContent = 
        formatCurrency(totalValue);
    
    document.getElementById('totalFinanced').textContent = 
        formatCurrency(result.totalPaid);
    
    document.getElementById('totalInterest').textContent = 
        formatCurrency(result.totalInterest);
    
    document.getElementById('breakdownTotalValue').textContent = 
        formatCurrency(totalValue);
    
    document.getElementById('breakdownDownPayment').textContent = 
        formatCurrency(result.downPayment);
    
    document.getElementById('breakdownFinanced').textContent = 
        formatCurrency(result.financedAmount);
    
    document.getElementById('breakdownMonthlyPayment').textContent = 
        formatCurrency(monthlyPayment) + ` × ${result.numberOfPayments}`;
    
    document.getElementById('breakdownTotalPayments').textContent = 
        formatCurrency(result.totalPayments);
    
    document.getElementById('breakdownFinalTotal').textContent = 
        formatCurrency(result.totalPaid);
}

// Botão de Nova Proposta
document.addEventListener('DOMContentLoaded', function() {
    document.getElementById('newProposalBtn').addEventListener('click', function() {
        const formSection = document.getElementById('formSection');
        const resultsSection = document.getElementById('results');
        
        // Fade out dos resultados
        resultsSection.style.opacity = '0';
        
        setTimeout(() => {
            resultsSection.classList.add('hidden');
            formSection.classList.remove('hidden');
            
            // Limpa o formulário
            document.getElementById('financingForm').reset();
            
            // Fade in do formulário
            setTimeout(() => {
                formSection.style.opacity = '1';
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }, 50);
        }, 500);
    });
});

// Função para gerar PDF
document.addEventListener('DOMContentLoaded', function() {
    document.getElementById('downloadPdfBtn').addEventListener('click', function() {
        if (!window.calculationResults) {
            alert('Nenhum cálculo disponível para download.');
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        const results = window.calculationResults;
        
        // Configurações
        const marginLeft = 20;
        let yPosition = 20;
        const lineHeight = 7;
        
        // Título
        doc.setFontSize(20);
        doc.setTextColor(0, 0, 0); // preto
        doc.text('Proposta do Im\u00F3vel', marginLeft, yPosition);
        
        yPosition += 15;
        
        // Data
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        const today = new Date().toLocaleDateString('pt-BR', { 
            day: '2-digit', 
            month: 'long', 
            year: 'numeric' 
        });
        doc.text(`Data: ${today}`, marginLeft, yPosition);
        
        yPosition += 15;
        
        // Dados do Imóvel
        doc.setFontSize(14);
        doc.setTextColor(0, 0, 0);
        doc.text('Dados do Im\u00F3vel', marginLeft, yPosition);
        
        yPosition += 10;
        
        doc.setFontSize(11);
        doc.setTextColor(60, 60, 60);
        
        doc.text(`Valor do Im\u00F3vel:`, marginLeft, yPosition);
        doc.text(formatCurrency(results.totalValue), 120, yPosition);
        yPosition += lineHeight;
        
        doc.text(`Entrada:`, marginLeft, yPosition);
        doc.text(formatCurrency(results.downPayment), 120, yPosition);
        yPosition += lineHeight;
        
        doc.text(`Saldo a Pagar:`, marginLeft, yPosition);
        doc.text(formatCurrency(results.financedAmount), 120, yPosition);
        yPosition += lineHeight;
        
        doc.text(`Taxa de Juros Mensal:`, marginLeft, yPosition);
        doc.text(`${results.interestRate.toFixed(2)}%`, 120, yPosition);
        yPosition += 15;
        
        // Linha separadora
        doc.setDrawColor(200, 200, 200);
        doc.line(marginLeft, yPosition, 190, yPosition);
        yPosition += 10;
        
        // Condições de Pagamento
        doc.setFontSize(14);
        doc.setTextColor(0, 0, 0);
        doc.text('Condi\u00E7\u00F5es de Pagamento', marginLeft, yPosition);
        
        yPosition += 10;
        
        doc.setFontSize(11);
        doc.setTextColor(60, 60, 60);
        
        doc.text(`Valor da Parcela Mensal:`, marginLeft, yPosition);
        doc.text(formatCurrency(results.monthlyPayment), 120, yPosition);
        yPosition += lineHeight;
        
        // Observação sobre juros
        doc.setFontSize(9);
        doc.setTextColor(100, 100, 100);
        doc.text(`* Valor j\u00E1 incluso os juros`, marginLeft + 5, yPosition);
        yPosition += lineHeight + 2;
        
        doc.setFontSize(11);
        doc.setTextColor(60, 60, 60);
        
        doc.text(`N\u00FAmero de Parcelas:`, marginLeft, yPosition);
        doc.text(`${results.numberOfPayments} meses`, 120, yPosition);
        yPosition += lineHeight;
        
        const years = Math.floor(results.numberOfPayments / 12);
        const months = results.numberOfPayments % 12;
        let duration = '';
        if (years > 0) {
            duration = `${years} ${years === 1 ? 'ano' : 'anos'}`;
            if (months > 0) {
                duration += ` e ${months} ${months === 1 ? 'm\u00EAs' : 'meses'}`;
            }
        } else {
            duration = `${months} ${months === 1 ? 'm\u00EAs' : 'meses'}`;
        }
        
        doc.text(`Dura\u00E7\u00E3o:`, marginLeft, yPosition);
        doc.text(duration, 120, yPosition);
        yPosition += 15;
        
        // Linha separadora
        doc.line(marginLeft, yPosition, 190, yPosition);
        yPosition += 10;
        
        // Resumo Financeiro
        doc.setFontSize(14);
        doc.setTextColor(0, 0, 0);
        doc.text('Resumo Financeiro', marginLeft, yPosition);
        
        yPosition += 10;
        
        doc.setFontSize(11);
        doc.setTextColor(60, 60, 60);
        
        doc.text(`Total das Parcelas:`, marginLeft, yPosition);
        doc.text(formatCurrency(results.totalPayments), 120, yPosition);
        yPosition += lineHeight;
        
        doc.text(`Total de Juros:`, marginLeft, yPosition);
        doc.text(formatCurrency(results.totalInterest), 120, yPosition);
        yPosition += lineHeight + 3;
        
        // Destaque para o total
        doc.setFillColor(236, 252, 203); // lime-100
        doc.rect(marginLeft - 2, yPosition - 5, 170, 10, 'F');
        
        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(132, 204, 22); // lime-600
        doc.text(`Valor Total do Im\u00F3vel:`, marginLeft, yPosition);
        doc.text(formatCurrency(results.totalPaid), 120, yPosition);
        
        yPosition += 20;
        
        // Observações
        doc.setFontSize(9);
        doc.setFont(undefined, 'normal');
        doc.setTextColor(100, 100, 100);
        doc.text('Observa\u00E7\u00F5es:', marginLeft, yPosition);
        yPosition += 5;
        doc.text('- C\u00E1lculo baseado no Sistema Price (Tabela Price)', marginLeft, yPosition);
        yPosition += 4;
        doc.text('- Parcelas fixas mensais', marginLeft, yPosition);
        yPosition += 4;
        doc.text('- Valores sujeitos a confirma\u00E7\u00E3o', marginLeft, yPosition);
        
        // Rodapé
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text('Documento gerado pela Calculadora de Venda de Im\u00F3vel', 105, 280, { align: 'center' });
        
        // Salvar PDF
        doc.save(`Proposta_Venda_Imovel_${new Date().getTime()}.pdf`);
    });
});

// Event listeners para aplicar máscaras nos inputs
document.addEventListener('DOMContentLoaded', function() {
    const totalValueInput = document.getElementById('totalValue');
    const downPaymentInput = document.getElementById('downPayment');
    const monthlyPaymentInput = document.getElementById('monthlyPayment');
    const interestRateInput = document.getElementById('interestRate');
    
    // Aplica máscara de moeda aos inputs de valor com controle de backspace
    [totalValueInput, downPaymentInput, monthlyPaymentInput].forEach(input => {
        input.addEventListener('keydown', function(e) {
            if (e.key === 'Backspace') {
                e.preventDefault();
                
                // Remove todos os caracteres não numéricos
                let cleanValue = this.value.replace(/\D/g, '');
                
                // Remove os 2 últimos dígitos
                cleanValue = cleanValue.slice(0, -2);
                
                // Se ficou vazio, limpa o campo
                if (!cleanValue || parseInt(cleanValue) === 0) {
                    this.value = '';
                    return;
                }
                
                // Reaplica a máscara com o novo valor
                let numValue = (parseFloat(cleanValue) / 100).toFixed(2);
                numValue = numValue.replace('.', ',');
                numValue = numValue.replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1.');
                this.value = 'R$ ' + numValue;
            }
        });
        
        input.addEventListener('input', function(e) {
            // Previne que o input seja processado se foi um backspace
            if (e.inputType === 'deleteContentBackward') {
                return;
            }
            applyMoneyMask(this);
        });
    });
    
    // Aplica máscara de porcentagem ao input de taxa com controle de backspace
    interestRateInput.addEventListener('keydown', function(e) {
        if (e.key === 'Backspace') {
            e.preventDefault();
            
            // Remove todos os caracteres não numéricos
            let cleanValue = this.value.replace(/\D/g, '');
            
            // Remove os 2 últimos dígitos
            cleanValue = cleanValue.slice(0, -1);
            
            // Se ficou vazio, limpa o campo
            if (!cleanValue || parseInt(cleanValue) === 0) {
                this.value = '';
                return;
            }
            
            // Reaplica a máscara com o novo valor
            const numValue = (parseFloat(cleanValue) / 100).toFixed(2);
            this.value = numValue.replace('.', ',') + '%';
        }
    });
    
    interestRateInput.addEventListener('input', function(e) {
        // Previne que o input seja processado se foi um backspace
        if (e.inputType === 'deleteContentBackward') {
            return;
        }
        applyPercentMask(this);
    });
});
