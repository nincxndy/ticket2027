const nameInput = document.getElementById('userName');
const displayName = document.getElementById('display-name');
const slipUpload = document.getElementById('slipUpload');
const slipPreview = document.getElementById('slip-preview');
const downloadBtn = document.getElementById('download-btn');
const ticket = document.getElementById('ticket');

// ===== ตั้งค่า =====
const PRICE_PER_PERSON = 320; // ราคาต่อคน (บาท)
const PROMPTPAY_ID = "";      // เบอร์พร้อมเพย์ของผู้จัดงาน ถ้าว่างจะไม่แสดง QR
const GAS_URL = "https://script.google.com/macros/s/AKfycbwqMJOV4kmpYVYsbGukMBADDKVSD8p2qz_p86wgwE3iAaLH84dkOBaPiTm6SRBjV-E8/exec";

const countInput = document.getElementById('guestCount');

function getCount() {
    return Math.min(20, Math.max(1, parseInt(countInput.value, 10) || 1));
}

function updatePrice() {
    const count = getCount();
    const total = count * PRICE_PER_PERSON;
    document.getElementById('price-detail').innerText = `${count} คน × ${PRICE_PER_PERSON.toLocaleString()} บาท`;
    document.getElementById('price-total').innerText = `ยอดโอน ${total.toLocaleString()} บาท`;
    document.getElementById('ticket-count').innerText = count;
    if (PROMPTPAY_ID) {
        document.getElementById('pay-qr').src = `https://promptpay.io/${PROMPTPAY_ID}/${total}.png`;
        document.getElementById('pay-info').hidden = false;
    }
}

function setCount(n) {
    countInput.value = n;
    countInput.value = getCount();
    updatePrice();
}

countInput.addEventListener('input', updatePrice);
countInput.addEventListener('change', () => setCount(getCount()));
document.getElementById('minus').addEventListener('click', () => setCount(getCount() - 1));
document.getElementById('plus').addEventListener('click', () => setCount(getCount() + 1));
updatePrice();

// 1. อัปเดตชื่อบนบัตรแบบ Real-time
nameInput.addEventListener('input', (e) => {
    displayName.innerText = e.target.value.toUpperCase() || "YOUR NAME";
});

// 2. แสดงตัวอย่างสลิป
slipUpload.addEventListener('change', function() {
    const file = this.files[0];
    if (file) {
        document.getElementById('upload-label').innerText = "✅ เลือกสลิปแล้ว (แตะเพื่อเปลี่ยน)";
        const reader = new FileReader();
        reader.onload = (e) => {
            slipPreview.innerHTML = `<img src="${e.target.result}" class="slip-preview-img" alt="สลิป">`;
        };
        reader.readAsDataURL(file);
    }
});

// 3. ฟังก์ชันแปลงไฟล์เป็น Base64
async function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = error => reject(error);
    });
}

// 4. ฟังก์ชันหลัก: ส่งไป Drive และโหลดบัตร
downloadBtn.addEventListener('click', async () => {
    const name = nameInput.value.trim();
    const file = slipUpload.files[0];

    if (!name || !file) {
        alert("กรุณากรอกชื่อและอัปโหลดสลิปด้วยครับ");
        return;
    }
    setCount(getCount());
    downloadBtn.innerText = "กำลังอัปโหลดข้อมูล...";
    downloadBtn.disabled = true;

    try {
        const count = getCount();
        const total = count * PRICE_PER_PERSON;

        // ส่งข้อมูลไป Google Drive (no-cors จึงอ่านผลตอบกลับไม่ได้)
        await fetch(GAS_URL, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "text/plain" },
            body: JSON.stringify({
                fileName: `HPNY2027_${name}_${count}คน_${total}บาท_${Date.now()}.jpg`,
                base64Image: await fileToBase64(file),
                contentType: file.type,
                guestName: name,
                guestCount: count
            })
        });

        await document.fonts.ready;
        const canvas = await html2canvas(ticket, { scale: 2, useCORS: true, backgroundColor: null });
        const link = document.createElement('a');
        link.download = `Ticket_${name}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();

        alert("ส่งข้อมูลแล้ว และบันทึกบัตรเชิญเรียบร้อย");
        location.reload();

    } catch (err) {
        console.error(err);
        alert("เกิดข้อผิดพลาด: " + err.message);
    } finally {
        downloadBtn.innerText = "ส่งข้อมูลและบันทึกบัตร";
        downloadBtn.disabled = false;
    }
});