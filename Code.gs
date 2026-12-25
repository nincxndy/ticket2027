// ===== ตั้งค่า =====
const PRICE_PER_PERSON = 500;            // ต้องตรงกับใน script.js
const FOLDER_ID = "ใส่_ID_โฟลเดอร์_DRIVE";
// คีย์ EasySlip: ใส่ที่ Project Settings > Script Properties ชื่อ EASYSLIP_KEY (ห้ามใส่ในหน้าเว็บ)

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    const name = String(req.guestName || "").trim().slice(0, 20);
    const count = Number(req.guestCount);
    if (!name || !Number.isInteger(count) || count < 1 || count > 20 || !req.base64Image) {
      return reply(false, "ข้อมูลไม่ครบหรือไม่ถูกต้อง");
    }
    const total = count * PRICE_PER_PERSON;  // คิดยอดที่เซิร์ฟเวอร์ ไม่เชื่อยอดจากหน้าเว็บ

    const props = PropertiesService.getScriptProperties();
    const res = UrlFetchApp.fetch("https://api.easyslip.com/v2/verify/bank", {
      method: "post",
      contentType: "application/json",
      headers: { Authorization: "Bearer " + props.getProperty("EASYSLIP_KEY") },
      payload: JSON.stringify({ base64: req.base64Image, matchAccount: true, matchAmount: total }),
      muteHttpExceptions: true
    });
    const result = JSON.parse(res.getContentText());

    if (!result.success) {
      console.log(res.getContentText());
      return reply(false, "ตรวจสลิปไม่ได้ กรุณาใช้รูปสลิปที่เห็น QR ชัดเจน หรือรอ 5 นาทีแล้วลองใหม่");
    }
    const data = result.data;
    if (!data.matchedAccount) return reply(false, "บัญชีผู้รับในสลิปไม่ตรงกับบัญชีผู้จัดงาน");
    if (data.isAmountMatched !== true) {
      return reply(false, "ยอดโอนไม่ตรง: ต้องโอน " + total + " บาท แต่สลิปเป็น " + data.amountInSlip + " บาท");
    }
    const ref = data.rawSlip && data.rawSlip.transRef;
    if (!ref) return reply(false, "อ่านเลขอ้างอิงในสลิปไม่ได้");

    // กันใช้สลิปเดิมซ้ำ
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (props.getProperty("slip_" + ref)) return reply(false, "สลิปนี้ถูกใช้ลงทะเบียนแล้ว");

      const ext = req.contentType === "image/png" ? "png" : "jpg";
      const fileName = "HPNY2027_" + name + "_" + count + "คน_" + total + "บาท_" + ref + "." + ext;
      const blob = Utilities.newBlob(Utilities.base64Decode(req.base64Image), req.contentType, fileName);
      DriveApp.getFolderById(FOLDER_ID).createFile(blob);
      props.setProperty("slip_" + ref, new Date().toISOString());
    } finally {
      lock.releaseLock();
    }
    return reply(true, "OK");
  } catch (err) {
    console.error(err);
    return reply(false, "ระบบขัดข้อง กรุณาแจ้งผู้จัดงาน");
  }
}

function reply(ok, message) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok, message: message }))
    .setMimeType(ContentService.MimeType.JSON);
}

// เปิด URL /exec ในเบราว์เซอร์ ต้องเห็น {"ok":true,...}
function doGet() {
  return reply(true, "Web App พร้อมใช้งาน");
}

// กด Run ฟังก์ชันนี้หนึ่งครั้งในหน้า Apps Script เพื่ออนุญาตสิทธิ์ Drive และการเรียก API ภายนอก
function setup() {
  console.log("โฟลเดอร์: " + DriveApp.getFolderById(FOLDER_ID).getName());
  console.log("มีคีย์ EasySlip: " + !!PropertiesService.getScriptProperties().getProperty("EASYSLIP_KEY"));
  UrlFetchApp.fetch("https://api.easyslip.com/v2/info", { muteHttpExceptions: true });
}