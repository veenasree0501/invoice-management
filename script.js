let currentInvoiceId = null;
let suggestions = [];
const columnPositions = [15, 25, 60, 80, 95, 110, 130, 145, 160, 175, 190, 280];
const form = document.getElementById('invoiceForm');
const saveBtn = document.getElementById('saveBtn');
const generatePdfBtn = document.getElementById('generatePdfBtn');
const loading = document.getElementById('loading');
const alertContainer = document.getElementById('alertContainer');
const totalAmount = document.getElementById('totalAmount');
const addressInput = document.getElementById('customer_address');
const addressSuggestions = document.getElementById('addressSuggestions');

function saveToLocalStorage(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
        return true;
    } catch (error) {
        return false;
    }
}

function loadFromLocalStorage(key) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
    } catch (error) {
        return null;
    }
}

function initializeLocalStorage() {
    if (!loadFromLocalStorage('invoices')) {
        saveToLocalStorage('invoices', []);
    }
    if (!loadFromLocalStorage('customers')) {
        saveToLocalStorage('customers', []);
    }
}

function showAlert(message, type = 'success') {
    alertContainer.innerHTML = `
        <div class="alert alert-${type}">
            ${message}
        </div>
    `;
    setTimeout(() => {
        alertContainer.innerHTML = '';
    }, 5000);
}

function loadInvoice(invoiceId) {
    try {
        const invoices = loadFromLocalStorage('invoices') || [];
        const invoice = invoices.find(inv => inv.invoice_id === invoiceId);
        
        if (invoice) {
            document.getElementById('invoice_id').value = invoice.invoice_id;
            document.getElementById('customer_address').value = invoice.customer_address;
            
            const goodsItems = document.getElementById('goodsItems');
            goodsItems.innerHTML = '';
            
            if (invoice.goods && Array.isArray(invoice.goods)) {
                invoice.goods.forEach((item, index) => {
                    if (index === 0) {
                        const firstItem = goodsItems.querySelector('.goods-item');
                        if (firstItem) {
                            firstItem.querySelector('.goods-description').value = item.description || '';
                            firstItem.querySelector('.goods-quantity').value = item.quantity || '';
                            firstItem.querySelector('.goods-price').value = item.price || '';
                            firstItem.querySelector('.goods-discount').value = item.discount || 0;
                        }
                    } else {
                        addGoodsItem();
                        const newItem = goodsItems.children[goodsItems.children.length - 1];
                        newItem.querySelector('.goods-description').value = item.description || '';
                        newItem.querySelector('.goods-quantity').value = item.quantity || '';
                        newItem.querySelector('.goods-price').value = item.price || '';
                        newItem.querySelector('.goods-discount').value = item.discount || 0;
                    }
                });
            }
            
            currentInvoiceId = invoiceId;
            calculateTotal();
            
            showAlert('Invoice loaded successfully!', 'success');
        } else {
            showAlert('Invoice not found', 'error');
        }
    } catch (error) {
        showAlert('Error loading invoice: ' + error.message, 'error');
    }
}

function getSuggestions(query) {
    if (query.length < 2) {
        addressSuggestions.style.display = 'none';
        return;
    }

    try {
        const customers = loadFromLocalStorage('customers') || [];
        suggestions = customers
            .filter(customer => customer.address.toLowerCase().includes(query.toLowerCase()))
            .slice(0, 5);
        displaySuggestions();
    } catch (error) {
    }
}

function displaySuggestions() {
    if (suggestions.length === 0) {
        addressSuggestions.style.display = 'none';
        return;
    }

    addressSuggestions.innerHTML = suggestions.map(customer => `
        <div class="suggestion-item" onclick="selectSuggestion('${customer.address}')">
            <div class="suggestion-details">${customer.address}</div>
        </div>
    `).join('');

    addressSuggestions.style.display = 'block';
}

function selectSuggestion(address) {
    document.getElementById('customer_address').value = address;
    addressSuggestions.style.display = 'none';
}

function addGoodsItem() {
    const goodsItems = document.getElementById('goodsItems');
    const newItem = document.createElement('div');
    newItem.className = 'goods-item';
    newItem.innerHTML = `
        <div class="form-row">
            <div class="form-group">
                <label>Description *</label>
                <input type="text" class="goods-description" required>
            </div>
            <div class="form-group">
                <label>Quantity *</label>
                <input type="number" class="goods-quantity" min="1" required>
            </div>
            <div class="form-group">
                <label>Price per Unit (₹) *</label>
                <input type="number" class="goods-price" min="0" step="0.01" required>
            </div>
            <div class="form-group">
                <label>Discount (₹)</label>
                <input type="number" class="goods-discount" min="0" step="0.01" value="0">
            </div>
            <div class="form-group">
                <button type="button" class="btn btn-danger btn-sm" onclick="removeGoodsItem(this)">Remove</button>
            </div>
        </div>
    `;
    goodsItems.appendChild(newItem);
    calculateTotal();
}

function removeGoodsItem(button) {
    const goodsItems = document.getElementById('goodsItems');
    if (goodsItems.children.length > 1) {
        button.closest('.goods-item').remove();
        calculateTotal();
    } else {
        showAlert('At least one goods item is required', 'error');
    }
}

function calculateTotal() {
    const goodsItems = document.querySelectorAll('.goods-item');
    let total = 0;
    
    goodsItems.forEach((item, index) => {
        const quantityInput = item.querySelector('.goods-quantity');
        const priceInput = item.querySelector('.goods-price');
        const discountInput = item.querySelector('.goods-discount');
        
        const quantity = parseFloat(quantityInput ? quantityInput.value : 0) || 0;
        const price = parseFloat(priceInput ? priceInput.value : 0) || 0;
        const discount = parseFloat(discountInput ? discountInput.value : 0) || 0;
        
        const itemTotal = (quantity * price) - discount;
        total += itemTotal;
    });
    
    document.getElementById('totalAmount').textContent = '₹' + total.toFixed(2);
}

function generatePDF() {
    try {
        if (typeof window.jspdf === 'undefined') {
            showAlert('PDF library not loaded. Please refresh the page.', 'error');
            return;
        }
        
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
    
        const invoiceId = document.getElementById('invoice_id').value;
        const customerAddress = document.getElementById('customer_address').value;
        
        const goodsItems = document.querySelectorAll('.goods-item');
        const goodsData = [];
        let totalAmount = 0;
        
        goodsItems.forEach((item, index) => {
            const description = item.querySelector('.goods-description').value;
            const quantity = parseFloat(item.querySelector('.goods-quantity').value);
            const price = parseFloat(item.querySelector('.goods-price').value);
            const discount = parseFloat(item.querySelector('.goods-discount').value) || 0;
            
            if (description && quantity && price) {
                const itemTotal = (quantity * price) - discount;
                totalAmount += itemTotal;
                goodsData.push({
                    description,
                    quantity,
                    price,
                    discount,
                    total: itemTotal
                });
            }
        });
        
        doc.setFont('helvetica');
        
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('Bill of Supply', 105, 20, { align: 'center' });
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.text('(ORIGINAL FOR RECIPIENT)', 190, 20, { align: 'right' });
        
        const unifiedTableStartX = 20;
        const unifiedTableStartY = 35;
        const leftSectionWidth = 80;
        const rightSectionWidth = 80;
        const goodsTableWidth = 170;
        const unifiedTableWidth = goodsTableWidth;
        const headerHeight = 90;
        const goodsTableHeight = 30;
        const unifiedTableHeight = headerHeight + goodsTableHeight;
        const cellHeight = 10;
        
        doc.line(unifiedTableStartX, unifiedTableStartY, unifiedTableStartX + unifiedTableWidth, unifiedTableStartY);
        doc.line(unifiedTableStartX, unifiedTableStartY + unifiedTableHeight, unifiedTableStartX + unifiedTableWidth, unifiedTableStartY + unifiedTableHeight);
        doc.line(unifiedTableStartX, unifiedTableStartY, unifiedTableStartX, unifiedTableStartY + unifiedTableHeight);
        doc.line(unifiedTableStartX + unifiedTableWidth, unifiedTableStartY, unifiedTableStartX + unifiedTableWidth, unifiedTableStartY + unifiedTableHeight);
        
        doc.line(unifiedTableStartX + leftSectionWidth, unifiedTableStartY, unifiedTableStartX + leftSectionWidth, unifiedTableStartY + unifiedTableHeight);
        
        doc.line(unifiedTableStartX, unifiedTableStartY + 40, unifiedTableStartX + leftSectionWidth, unifiedTableStartY + 40);
        
        for (let i = 1; i <= 9; i++) {
            const y = unifiedTableStartY + (i * cellHeight);
            doc.line(unifiedTableStartX + leftSectionWidth, y, unifiedTableStartX + unifiedTableWidth, y);
        }
        
        const invoiceLabelColumnWidth = 40;
        doc.line(unifiedTableStartX + leftSectionWidth + invoiceLabelColumnWidth, unifiedTableStartY, unifiedTableStartX + leftSectionWidth + invoiceLabelColumnWidth, unifiedTableStartY + headerHeight);
        
        doc.line(unifiedTableStartX, unifiedTableStartY + headerHeight, unifiedTableStartX + unifiedTableWidth, unifiedTableStartY + headerHeight);
        
        const goodsColumnPositions = [20, 30, 50, 65, 75, 85, 100, 115, 130, 145, 160];
        goodsColumnPositions.forEach(x => {
            if (x !== 100) {
                doc.line(x, unifiedTableStartY + headerHeight, x, unifiedTableStartY + unifiedTableHeight);
            }
        });
        
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.text('ABC (CHENNAI)', unifiedTableStartX + 2, unifiedTableStartY + 7);
        doc.setFont('helvetica', 'normal');
        doc.text('NO: 25, 3B 3RD FLOOR, TNAGAR,', unifiedTableStartX + 2, unifiedTableStartY + 17);
        doc.text('CHENNAI600017, TAMILNADU, INDIA', unifiedTableStartX + 2, unifiedTableStartY + 27);
        doc.text('GST: 12234567899', unifiedTableStartX + 2, unifiedTableStartY + 37);
        
        doc.setFont('helvetica', 'bold');
        doc.text('Buyer (Bill to)', unifiedTableStartX + 2, unifiedTableStartY + 47);
        doc.setFont('helvetica', 'normal');
        const buyerAddress = customerAddress.length > 25 ? customerAddress.substring(0, 25) + '...' : customerAddress;
        doc.text(buyerAddress, unifiedTableStartX + 2, unifiedTableStartY + 57);
        doc.text('GST: 12234567899.', unifiedTableStartX + 2, unifiedTableStartY + 67);
        doc.text('Email:', unifiedTableStartX + 2, unifiedTableStartY + 77);
        doc.text('FSSAI No.:', unifiedTableStartX + 2, unifiedTableStartY + 87);
        
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        
        doc.text('Invoice No.: ' + invoiceId, unifiedTableStartX + leftSectionWidth + 2, unifiedTableStartY + 7);
        doc.text('Dated: 29-Aug-25', unifiedTableStartX + leftSectionWidth + invoiceLabelColumnWidth + 2, unifiedTableStartY + 7);
        
        doc.text('Delivery Note', unifiedTableStartX + leftSectionWidth + 2, unifiedTableStartY + 17);
        doc.text('Mode/Terms of Payment', unifiedTableStartX + leftSectionWidth + invoiceLabelColumnWidth + 2, unifiedTableStartY + 17);
        
        doc.text('Reference No. & Date.', unifiedTableStartX + leftSectionWidth + 2, unifiedTableStartY + 27);
        doc.text('Other References', unifiedTableStartX + leftSectionWidth + invoiceLabelColumnWidth + 2, unifiedTableStartY + 27);
        
        doc.text('Buyer\'s Order No.', unifiedTableStartX + leftSectionWidth + 2, unifiedTableStartY + 37);
        doc.text('Order Date: 29-Aug-25', unifiedTableStartX + leftSectionWidth + invoiceLabelColumnWidth + 2, unifiedTableStartY + 37);
        
        doc.text('Dispatch Doc No', unifiedTableStartX + leftSectionWidth + 2, unifiedTableStartY + 47);
        doc.text('Delivery Note Date', unifiedTableStartX + leftSectionWidth + invoiceLabelColumnWidth + 2, unifiedTableStartY + 47);
        
        doc.text('Dispatched through', unifiedTableStartX + leftSectionWidth + 2, unifiedTableStartY + 57);
        const destinationText = customerAddress.length > 8 ? customerAddress.substring(0, 8) + '...' : customerAddress;
        doc.text('Destination: ' + destinationText, unifiedTableStartX + leftSectionWidth + invoiceLabelColumnWidth + 2, unifiedTableStartY + 57);
        
        doc.text('Bill of Lading/LR-RR No.', unifiedTableStartX + leftSectionWidth + 2, unifiedTableStartY + 67);
        doc.text('Motor Vehicle No.: TN 18 S 2224', unifiedTableStartX + leftSectionWidth + invoiceLabelColumnWidth + 2, unifiedTableStartY + 67);
        
        doc.text('Terms of Delivery', unifiedTableStartX + leftSectionWidth + 2, unifiedTableStartY + 77);
        const deliveryText = 'DELIVERY AT ' + customerAddress;
        const deliveryTextShort = deliveryText.length > 10 ? deliveryText.substring(0, 10) + '...' : deliveryText;
        doc.text('Terms: ' + deliveryTextShort, unifiedTableStartX + leftSectionWidth + invoiceLabelColumnWidth + 2, unifiedTableStartY + 77);
        
        const goodsTableTop = unifiedTableStartY + headerHeight + 5;
        doc.setFontSize(8);
        
        doc.text('SI No', 25, goodsTableTop, { align: 'center' });
        
        doc.text('Description', 40, goodsTableTop, { align: 'center' });
        doc.text('of Goods', 40, goodsTableTop + 4, { align: 'center' });
        
        doc.text('HSN/SAC', 57.5, goodsTableTop, { align: 'center' });
        
        doc.text('No of', 70, goodsTableTop, { align: 'center' });
        doc.text('Bags', 70, goodsTableTop + 4, { align: 'center' });
        
        doc.text('Quantity', 80, goodsTableTop, { align: 'center' });
        doc.text('in Kg', 80, goodsTableTop + 4, { align: 'center' });
        
        doc.text('Rate', 92.5, goodsTableTop, { align: 'center' });
        
        doc.text('Bag Qt', 107.5, goodsTableTop, { align: 'center' });
        
        doc.text('Per Kg', 122.5, goodsTableTop, { align: 'center' });
        
        doc.text('Discount', 137.5, goodsTableTop, { align: 'center' });
        
        doc.text('GST', 152.5, goodsTableTop, { align: 'center' });
        
        doc.text('Amount', 175, goodsTableTop, { align: 'center' });

        const tableRight = 190;
        
        doc.line(20, goodsTableTop - 5, tableRight, goodsTableTop - 5);
        doc.line(20, goodsTableTop + 8, tableRight, goodsTableTop + 8);

        let currentY = goodsTableTop + 13;
        let grandTotal = 0;
        
        goodsData.forEach((item, index) => {
            
            const bags = Math.ceil(item.quantity / 50);
            const kgs = item.quantity;
            const bagQt = 50;
            const perKg = item.price / bagQt;
            const taxableValue = item.quantity * item.price;
            const gstAmount = taxableValue * 0.18;
            const itemTotal = taxableValue + gstAmount - item.discount;
            grandTotal += itemTotal;
            
            doc.setFontSize(8);
            doc.text((index + 1).toString(), 25, currentY, { align: 'center' });
            
            const descriptionText = item.description;
            const descriptionWidth = doc.getTextWidth(descriptionText);
            if (descriptionWidth > 15) {
                currentY = wrapText(doc, descriptionText, 40, currentY, 15, 4);
            } else {
                doc.text(descriptionText, 40, currentY, { align: 'center' });
            }
            
            doc.text('07139010', 57.5, currentY, { align: 'center' });
            
            doc.text(bags + ' BAGS', 70, currentY, { align: 'center' });
            
            doc.text(kgs + ' KGS', 80, currentY, { align: 'center' });
            
            doc.text(item.price.toFixed(2), 92.5, currentY, { align: 'center' });
            doc.text('(PER BAG)', 92.5, currentY + 4, { align: 'center' });
            
            doc.text(bagQt + ' KG', 107.5, currentY, { align: 'center' });
            
            doc.text(perKg.toFixed(0) + '/-', 122.5, currentY, { align: 'center' });
            
            doc.text(item.discount.toFixed(2), 137.5, currentY, { align: 'center' });
            
            doc.setFontSize(6);
            doc.text('Inclusive GST', 152.5, currentY, { align: 'center' });
            doc.setFontSize(8);
            
            doc.text(itemTotal.toFixed(2), 175, currentY, { align: 'center' });
            
            currentY += 10;
        });
        
        doc.line(20, currentY, 190, currentY);
        
        const totalY = currentY + 5;
        const superDiscount = grandTotal * 0.03;
        const finalTotal = grandTotal - superDiscount;
        
        const summaryTableStartX = 20;
        const summaryTableStartY = totalY;
        const summaryTableWidth = 170;
        const summaryTableHeight = 35;
        
        doc.line(summaryTableStartX, summaryTableStartY, summaryTableStartX + summaryTableWidth, summaryTableStartY);
        doc.line(summaryTableStartX, summaryTableStartY + summaryTableHeight, summaryTableStartX + summaryTableWidth, summaryTableStartY + summaryTableHeight);
        doc.line(summaryTableStartX, summaryTableStartY, summaryTableStartX, summaryTableStartY + summaryTableHeight);
        doc.line(summaryTableStartX + summaryTableWidth, summaryTableStartY, summaryTableStartX + summaryTableWidth, summaryTableStartY + summaryTableHeight);
        
        doc.line(summaryTableStartX, summaryTableStartY + 7.5, summaryTableStartX + summaryTableWidth, summaryTableStartY + 7.5);
        doc.line(summaryTableStartX, summaryTableStartY + 15, summaryTableStartX + summaryTableWidth, summaryTableStartY + 15);
        doc.line(summaryTableStartX, summaryTableStartY + 22.5, summaryTableStartX + summaryTableWidth, summaryTableStartY + 22.5);
        
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text('Total', summaryTableStartX + 110, summaryTableStartY + 5);
        doc.text(grandTotal.toFixed(2), summaryTableStartX + 160, summaryTableStartY + 5, { align: 'right' });
        
        doc.text('Super Discount 3%', summaryTableStartX + 110, summaryTableStartY + 12.5);
        doc.text(superDiscount.toFixed(2), summaryTableStartX + 160, summaryTableStartY + 12.5, { align: 'right' });
        
        doc.text('Grand Total', summaryTableStartX + 110, summaryTableStartY + 20);
        doc.text(finalTotal.toFixed(2), summaryTableStartX + 160, summaryTableStartY + 20, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        
        doc.setFontSize(8);
        doc.text('Amount Chargeable (in words):', summaryTableStartX + 2, summaryTableStartY + 26);
        doc.text('INR ' + numberToWords(Math.floor(finalTotal)) + ' Only', summaryTableStartX + 2, summaryTableStartY + 31);
        doc.text('E. & O.E', summaryTableStartX + 120, summaryTableStartY + 26);
        doc.setFontSize(10);
        
        const hsnTableStartX = 20;
        const hsnTableStartY = summaryTableStartY + summaryTableHeight;
        const hsnTableWidth = 170;
        const hsnTableHeight = 20;
        
        doc.line(hsnTableStartX, hsnTableStartY, hsnTableStartX + hsnTableWidth, hsnTableStartY);
        doc.line(hsnTableStartX, hsnTableStartY + hsnTableHeight, hsnTableStartX + hsnTableWidth, hsnTableStartY + hsnTableHeight);
        doc.line(hsnTableStartX, hsnTableStartY, hsnTableStartX, hsnTableStartY + hsnTableHeight);
        doc.line(hsnTableStartX + hsnTableWidth, hsnTableStartY, hsnTableStartX + hsnTableWidth, hsnTableStartY + hsnTableHeight);
        
        doc.line(hsnTableStartX + 140, hsnTableStartY, hsnTableStartX + 140, hsnTableStartY + hsnTableHeight);
        
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.text('HSN/SAC', hsnTableStartX + 2, hsnTableStartY + 7);
        doc.text('Taxable Value', hsnTableStartX + 145, hsnTableStartY + 7);
        doc.setFont('helvetica', 'normal');
        
        doc.line(hsnTableStartX, hsnTableStartY + 10, hsnTableStartX + hsnTableWidth, hsnTableStartY + 10);
        
        doc.text('07139010', hsnTableStartX + 2, hsnTableStartY + 17);
        doc.text(finalTotal.toFixed(2), hsnTableStartX + 145, hsnTableStartY + 17);
        
        doc.text('Tax Amount (in words): NIL', hsnTableStartX + 2, hsnTableStartY + hsnTableHeight + 5);
        
        const footerTableStartX = 20;
        const footerTableStartY = hsnTableStartY + hsnTableHeight;
        const footerTableWidth = 170;
        const footerTableHeight = 60;
        
        doc.line(footerTableStartX, footerTableStartY, footerTableStartX + footerTableWidth, footerTableStartY);
        doc.line(footerTableStartX, footerTableStartY + footerTableHeight, footerTableStartX + footerTableWidth, footerTableStartY + footerTableHeight);
        doc.line(footerTableStartX, footerTableStartY, footerTableStartX, footerTableStartY + footerTableHeight);
        doc.line(footerTableStartX + footerTableWidth, footerTableStartY, footerTableStartX + footerTableWidth, footerTableStartY + footerTableHeight);
        
        doc.line(footerTableStartX + 85, footerTableStartY, footerTableStartX + 85, footerTableStartY + 40);
        
        doc.line(footerTableStartX, footerTableStartY + 40, footerTableStartX + footerTableWidth, footerTableStartY + 40);
        
        doc.text('Receiver name:', footerTableStartX + 2, footerTableStartY + 15);
        doc.text('Receiver Signature:', footerTableStartX + 2, footerTableStartY + 22);
        doc.text('Receiver seal:', footerTableStartX + 2, footerTableStartY + 29);
        doc.text('Authorised Signatory', footerTableStartX + 2, footerTableStartY + 36);
        
        doc.setFont('helvetica', 'bold');
        doc.text('Company\'s Bank Details:', footerTableStartX + 90, footerTableStartY + 8);
        doc.setFont('helvetica', 'normal');
        doc.text('A/c Holder\'s Name : ABC', footerTableStartX + 90, footerTableStartY + 15);
        doc.text('Bank Name A/c No. : SBI - 4340733', footerTableStartX + 90, footerTableStartY + 22);
        doc.text('Branch & IFS Code : SBIN0001234', footerTableStartX + 90, footerTableStartY + 29);
        doc.text('BESANT NAGAR', footerTableStartX + 90, footerTableStartY + 36);
        
        doc.setFont('helvetica', 'bold');
        doc.text('Declaration:', footerTableStartX + 2, footerTableStartY + 45);
        doc.setFont('helvetica', 'normal');
        doc.text('We declare that this invoice shows the actual price of the goods described and that all particulars are true', footerTableStartX + 2, footerTableStartY + 52);
        doc.text('Kindly acknowledge the goods are in good condition', footerTableStartX + 2, footerTableStartY + 55);
        
        const timestamp = new Date().getTime();
        doc.save(`invoice_${invoiceId}_${timestamp}.pdf`);
        showAlert('PDF downloaded successfully!', 'success');
        
    } catch (error) {
        showAlert('Error generating PDF: ' + error.message, 'error');
    }
}

function numberToWords(num) {
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
    const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    
    if (num === 0) return 'Zero';
    
    let result = '';
    let wholePart = Math.floor(num);
    const decimalPart = Math.round((num - wholePart) * 100);
    
    if (wholePart >= 1000000) {
        result += numberToWords(Math.floor(wholePart / 1000000)) + ' Million ';
        wholePart %= 1000000;
    }
    
    if (wholePart >= 1000) {
        result += numberToWords(Math.floor(wholePart / 1000)) + ' Thousand ';
        wholePart %= 1000;
    }
    
    if (wholePart >= 100) {
        result += ones[Math.floor(wholePart / 100)] + ' Hundred ';
        wholePart %= 100;
    }
    
    if (wholePart >= 20) {
        result += tens[Math.floor(wholePart / 10)] + ' ';
        wholePart %= 10;
    } else if (wholePart >= 10) {
        result += teens[wholePart - 10] + ' ';
        wholePart = 0;
    }
    
    if (wholePart > 0) {
        result += ones[wholePart] + ' ';
    }
    
    if (decimalPart > 0) {
        result += 'and ' + decimalPart + '/100';
    }
    
    return result.trim();
}

function wrapText(doc, text, x, y, maxWidth, lineHeight = 4) {
    const words = text.split(' ');
    let line = '';
    let currentY = y;
    
    for (let i = 0; i < words.length; i++) {
        const testLine = line + words[i] + ' ';
        const textWidth = doc.getTextWidth(testLine);
        
        if (textWidth > maxWidth && line !== '') {
            doc.text(line, x, currentY);
            line = words[i] + ' ';
            currentY += lineHeight;
        } else {
            line = testLine;
        }
    }
    doc.text(line, x, currentY);
    return currentY;
}

function checkPageBreak(doc, currentY, requiredSpace = 20) {
    if (currentY + requiredSpace > 250) {
        doc.addPage();
        return 20;
    }
    return currentY;
}

document.addEventListener('DOMContentLoaded', function() {
    initializeLocalStorage();
    
    calculateTotal();
    
    document.addEventListener('input', function(e) {
        if (e.target.classList.contains('goods-quantity') || 
            e.target.classList.contains('goods-price') || 
            e.target.classList.contains('goods-discount')) {
            calculateTotal();
        }
    });

    addressInput.addEventListener('input', (e) => {
        getSuggestions(e.target.value);
    });

    addressInput.addEventListener('blur', () => {
        setTimeout(() => {
            addressSuggestions.style.display = 'none';
        }, 200);
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const goodsItems = document.querySelectorAll('.goods-item');
        const goods = [];
        let totalAmount = 0;
        
        goodsItems.forEach(item => {
            const description = item.querySelector('.goods-description').value;
            const quantity = parseFloat(item.querySelector('.goods-quantity').value) || 0;
            const price = parseFloat(item.querySelector('.goods-price').value) || 0;
            const discount = parseFloat(item.querySelector('.goods-discount').value) || 0;
            
            if (description && quantity && price) {
                const itemTotal = (quantity * price) - discount;
                totalAmount += itemTotal;
                goods.push({
                    description,
                    quantity,
                    price,
                    discount,
                    total: itemTotal
                });
            }
        });

        const invoiceData = {
            invoice_id: document.getElementById('invoice_id').value,
            customer_address: document.getElementById('customer_address').value,
            goods: goods,
            total_amount: totalAmount,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };

        loading.style.display = 'block';
        saveBtn.disabled = true;

        try {
            const invoices = loadFromLocalStorage('invoices') || [];
            
            const existingIndex = invoices.findIndex(inv => inv.invoice_id === invoiceData.invoice_id);
            
            if (existingIndex >= 0) {
                invoices[existingIndex] = invoiceData;
                showAlert('Invoice updated successfully!', 'success');
            } else {
                invoices.push(invoiceData);
                showAlert('Invoice created successfully!', 'success');
            }
            
            if (saveToLocalStorage('invoices', invoices)) {
                const customers = loadFromLocalStorage('customers') || [];
                if (!customers.find(c => c.address === invoiceData.customer_address)) {
                    customers.push({ address: invoiceData.customer_address });
                    saveToLocalStorage('customers', customers);
                }
                
                currentInvoiceId = invoiceData.invoice_id;
            } else {
                showAlert('Error saving invoice to storage', 'error');
            }
        } catch (error) {
            showAlert('Error saving invoice: ' + error.message, 'error');
        } finally {
            loading.style.display = 'none';
            saveBtn.disabled = false;
        }
    });

    generatePdfBtn.addEventListener('click', () => {
        const invoiceId = document.getElementById('invoice_id').value;
        const customerAddress = document.getElementById('customer_address').value;
        const goodsItems = document.querySelectorAll('.goods-item');
        
        if (!invoiceId || !customerAddress || goodsItems.length === 0) {
            showAlert('Please fill in all required fields first', 'error');
            return;
        }
        
        let hasValidItem = false;
        goodsItems.forEach(item => {
            const description = item.querySelector('.goods-description').value;
            const quantity = item.querySelector('.goods-quantity').value;
            const price = item.querySelector('.goods-price').value;
            if (description && quantity && price) {
                hasValidItem = true;
            }
        });
        
        if (!hasValidItem) {
            showAlert('Please fill in at least one complete goods item', 'error');
            return;
        }
        
        generatePDF();
    });
    
    const urlParams = new URLSearchParams(window.location.search);
    const invoiceId = urlParams.get('invoice_id');
    if (invoiceId) {
        loadInvoice(invoiceId);
    }
});
