Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

Dim currentDir, jarPath, tempPath, jarUrl, psCmd, ret, ans, ansStart
currentDir = fso.GetParentFolderName(WScript.ScriptFullName)
jarPath = currentDir & "\programm\zuordner-app.jar"
tempPath = currentDir & "\programm\zuordner-app.jar.download"
jarUrl = "https://raw.githubusercontent.com/Bolllix/ZuOrnder-1.0/main/desktop-app/ZuORDNER-Desktop/programm/zuordner-app.jar"

ans = MsgBox("Jetzt die neueste Version von ZuORDNER laden?" & vbCrLf & vbCrLf & "Ihre Daten sind getrennt vom Programm gespeichert.", vbQuestion + vbYesNo, "ZuORDNER Update")

If ans = vbYes Then
    Set procEnv = WshShell.Environment("Process")
    procEnv("ZUORDNER_JAR") = jarPath
    procEnv("ZUORDNER_DOWNLOAD") = tempPath
    psCmd = "powershell -NoProfile -WindowStyle Hidden -Command ""$ErrorActionPreference = 'Stop'; " & _
        "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; " & _
        "$web = New-Object System.Net.WebClient; $tmp = $env:ZUORDNER_DOWNLOAD; " & _
        "$meta = $web.DownloadString('https://raw.githubusercontent.com/Bolllix/ZuOrnder-1.0/main/desktop-app/version.json?t=' + [DateTime]::UtcNow.Ticks) | ConvertFrom-Json; " & _
        "$web.DownloadFile('" & jarUrl & "?v=' + $meta.version, $tmp); " & _
        "if ((Get-FileHash -LiteralPath $tmp -Algorithm SHA256).Hash -ne $meta.sha256) { exit 1 }; " & _
        "Move-Item -LiteralPath $tmp -Destination $env:ZUORDNER_JAR -Force; exit 0"""
    ret = WshShell.Run(psCmd, 0, True)

    If ret = 0 Then
        ansStart = MsgBox("ZuORDNER wurde erfolgreich auf den neuesten Stand gebracht!" & vbCrLf & vbCrLf & "Programm jetzt starten?", vbInformation + vbYesNo, "Update erfolgreich")
        If ansStart = vbYes Then
            WshShell.Run "wscript.exe """ & currentDir & "\ZuORDNER starten.vbs"""
        End If
    Else
        MsgBox "Das Update konnte nicht heruntergeladen werden." & vbCrLf & "Bitte stellen Sie sicher, dass eine aktive Internetverbindung besteht.", vbCritical, "Update fehlgeschlagen"
    End If
End If
