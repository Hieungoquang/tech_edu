$base='http://localhost:61095'
try {
    $sess = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    $r = Invoke-WebRequest "$base/auth/register" -WebSession $sess -UseBasicParsing
    $m = [regex]::Match($r.Content, '<input[^>]*type="hidden"[^>]*name="([^"]+)"[^>]*value="([^"]+)"')
    if (!$m.Success) { Write-Output 'CSRF not found'; exit 2 }
    $name=$m.Groups[1].Value; $token=$m.Groups[2].Value
    Write-Output "Found csrf name=$name token=$token"
    $uniq = [guid]::NewGuid().ToString().Substring(0,6)
    $email = "autotest+$uniq@example.com"
    $body = @{
        fullname='Auto Tester'
        email=$email
        password='Password123'
        confirmPassword='Password123'
        role='student'
        agree='true'
    }
    $body[$name] = $token
    $resp = Invoke-WebRequest "$base/auth/register" -Method POST -Body $body -WebSession $sess -UseBasicParsing -MaximumRedirection 0 -ErrorAction SilentlyContinue
    if ($null -eq $resp) { Write-Output 'No response from register'; exit 3 }
    Write-Output "Register status: $($resp.StatusCode)"
    if ($resp.StatusCode -eq 302) { Write-Output 'Register redirected (likely success).' } else { $cont = [System.Text.Encoding]::UTF8.GetString($resp.RawContent); if ($cont -match 'Đăng ký thành công' -or $cont -match 'auth-alert-success') { Write-Output 'Register page contains success message.' } else { Write-Output 'Register response contains no success message. Snippet:'; Write-Output $cont.Substring(0,[math]::Min(800,$cont.Length)) } }

    # now login
    $r2 = Invoke-WebRequest "$base/auth/login" -WebSession $sess -UseBasicParsing
    $m2 = [regex]::Match($r2.Content, '<input[^>]*type="hidden"[^>]*name="([^"]+)"[^>]*value="([^"]+)"')
    if (!$m2.Success) { Write-Output 'Login CSRF not found'; exit 4 }
    $name2=$m2.Groups[1].Value; $token2=$m2.Groups[2].Value
    Write-Output "Login csrf name=$name2 token=$token2"
    $loginBody = @{email=$email; password='Password123'}
    $loginBody[$name2] = $token2
    $loginResp = Invoke-WebRequest "$base/auth/login" -Method POST -Body $loginBody -WebSession $sess -UseBasicParsing -MaximumRedirection 0 -ErrorAction SilentlyContinue
    if ($null -eq $loginResp) { Write-Output 'No response from login'; exit 5 }
    Write-Output "Login status: $($loginResp.StatusCode)"
    if ($loginResp.StatusCode -eq 302) {
        Write-Output 'Login redirected (likely success). Now requesting /courses to verify authenticated view.'
        $courses = Invoke-WebRequest "$base/courses" -WebSession $sess -UseBasicParsing -MaximumRedirection 5 -ErrorAction SilentlyContinue
        if ($null -eq $courses) { Write-Output 'No response from courses'; exit 6 }
        Write-Output "Courses status: $($courses.StatusCode)"
        $cont2 = [System.Text.Encoding]::UTF8.GetString($courses.RawContent)
        Write-Output 'Courses snippet:'
        Write-Output $cont2.Substring(0,[math]::Min(800,$cont2.Length))
    } else {
        $c = [System.Text.Encoding]::UTF8.GetString($loginResp.RawContent)
        Write-Output 'Login failed, snippet:'
        Write-Output $c.Substring(0,[math]::Min(800,$c.Length))
    }
} catch {
    Write-Output "ERROR: $_"
    exit 9
}
