//! Local receipt preview for the owner's dashboard. All values are whole INR.
//! rustc --edition=2021 --target=wasm32-unknown-unknown --crate-type=cdylib -C opt-level=z -C panic=abort -C strip=symbols src/ledger.rs -o src/ledger.wasm
#![no_std]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

const MAX: i32 = 9_999_999;
#[no_mangle]
pub extern "C" fn balance_after(fee: i32, discount: i32, received: i32, payment: i32) -> i32 {
    if !(0..=MAX).contains(&fee) || !(0..=fee).contains(&discount)
        || !(0..=fee-discount).contains(&received) || !(0..=MAX).contains(&payment) {
        return -1;
    }
    let outstanding = fee - discount - received;
    if payment > outstanding { return -2; }
    outstanding - payment
}

#[no_mangle]
pub extern "C" fn receipt_total(total: i32, amount: i32, voided: bool) -> i32 {
    if !(0..=MAX).contains(&total) || !(1..=MAX).contains(&amount) { return -1; }
    if voided { return total; }
    if total + amount > MAX { return -1; }
    total + amount
}
