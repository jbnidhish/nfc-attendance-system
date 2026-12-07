
package com.attendance.student

import android.app.Activity
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.NfcAdapter
import android.nfc.Tag

class
NfcReader(
    private val activity: Activity,
    private val onTagRead: (String) -> Unit,
    private val onError: (String) -> Unit
) {
    private val adapter = NfcAdapter.getDefaultAdapter(activity)

    fun isAvailable(): Boolean = adapter != null

    fun isEnabled(): Boolean = adapter?.isEnabled == true

    fun startScanning() {
        if (adapter == null) {
            onError("This device does not support NFC")
            return
        }

        if (!adapter.isEnabled) {
            onError("Please enable NFC in phone settings")
            return
        }

        adapter.enableReaderMode(
            activity,
            { tag -> readTag(tag) },
            NfcAdapter.FLAG_READER_NFC_A or
                    NfcAdapter.FLAG_READER_NFC_B or
                    NfcAdapter.FLAG_READER_NFC_F or
                    NfcAdapter.FLAG_READER_NFC_V,
            android.os.Bundle().apply {
                putInt(
                    NfcAdapter.EXTRA_READER_PRESENCE_CHECK_DELAY,
                    250
                )
            }
        )
    }

    fun stopScanning() {
        adapter?.disableReaderMode(activity)
    }

    private fun readTag(tag: Tag) {
        try {
            val ndef = android.nfc.tech.Ndef.get(tag)

            if (ndef == null) {
                showError("This NFC tag does not contain NDEF data")
                return
            }

            ndef.connect()
            val message: NdefMessage? = ndef.ndefMessage
            ndef.close()

            val record = message?.records?.firstOrNull()

            if (record == null) {
                showError("No data found on NFC tag")
                return
            }

            if (
                record.tnf != NdefRecord.TNF_WELL_KNOWN ||
                !record.type.contentEquals(NdefRecord.RTD_TEXT)
            ) {
                showError("Please use an NFC text record")
                return
            }

            val payload = record.payload
            if (payload.isEmpty()) {
                showError("NFC tag contains empty data")
                return
            }

            val languageLength = payload[0].toInt() and 0x3F

            if (payload.size <= languageLength) {
                showError("Invalid NFC text record")
                return
            }

            val classroomId = String(
                payload,
                languageLength + 1,
                payload.size - languageLength - 1,
                Charsets.UTF_8
            ).trim()

            if (classroomId.isBlank()) {
                showError("Empty classroom identifier")
                return
            }

            activity.runOnUiThread {
                onTagRead(classroomId)
            }

        } catch (e: Exception) {
            showError("NFC reading failed: ${e.message}")
        }
    }

    private fun showError(message: String) {
        activity.runOnUiThread {
            onError(message)
        }
    }
}
