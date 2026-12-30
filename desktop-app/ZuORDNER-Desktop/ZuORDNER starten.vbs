Option Explicit
Dim shell, fso, folder, jar, url, i, startError
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
jar = folder & "\programm\zuordner-app.jar"
url = "http://localhost:8080"

Function Ready()
    Dim req
    Ready = False
    On Error Resume Next
    Set req = CreateObject("WinHttp.WinHttpRequest.5.1")
    req.SetTimeouts 500, 500, 500, 1000
    req.Open "GET", "http://127.0.0.1:8080/api/system/update-status", False
    req.SetProxy 1
    req.Send
    If Err.Number = 0 Then
        If req.Status = 200 Then Ready = InStr(req.ResponseText, "currentVersion") > 0
    End If
    On Error GoTo 0
End Function

If Not Ready() Then
    If Not fso.FileExists(jar) Then
        MsgBox "Bitte die ZIP-Datei zuerst komplett entpacken. Der Unterordner programm wird zum Starten gebraucht.", vbExclamation, "ZuORDNER"
        WScript.Quit 1
    End If
    On Error Resume Next
    shell.CurrentDirectory = folder
    shell.Run "javaw.exe -jar """ & jar & """", 0, False
    startError = Err.Number
    On Error GoTo 0
    If startError <> 0 Then
        MsgBox "Java konnte nicht gestartet werden. Bitte Java ab Version 17 installieren.", vbExclamation, "ZuORDNER"
        WScript.Quit 1
    End If
    For i = 1 To 60
        WScript.Sleep 500
        If Ready() Then Exit For
    Next
    If i > 60 Then
        MsgBox "ZuORDNER ist noch nicht erreichbar. Bitte Java ab Version 17 und den lokalen Port 8080 pruefen.", vbExclamation, "ZuORDNER"
        WScript.Quit 1
    End If
End If
shell.Run url
